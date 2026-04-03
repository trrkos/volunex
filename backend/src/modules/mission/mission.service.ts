import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MissionStatus, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DNAService } from '../dna/dna.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { MissionGateway } from './mission.gateway';
import type { CreateMissionDto } from './dto/create-mission.dto';

interface GeneratedTask {
  title: string;
  description: string;
  priority: number;
  requiredDNA: string | null;
  estimatedHours: number;
}

@Injectable()
export class MissionService {
  private readonly logger = new Logger(MissionService.name);
  private readonly mlUrl: string;
  private gateway: MissionGateway | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly dnaService: DNAService,
    private readonly notifications: NotificationsService,
  ) {
    this.mlUrl = this.config.get<string>('ML_SERVICE_URL', 'http://localhost:8000');
  }

  setGateway(gw: MissionGateway): void {
    this.gateway = gw;
  }

  async createMission(crisisId: string, dto: CreateMissionDto) {
    const crisis = await this.prisma.crisis.findUnique({ where: { id: crisisId } });
    if (!crisis) throw new NotFoundException('Crisis not found');

    const mission = await this.prisma.mission.create({
      data: {
        crisisId,
        title: dto.title,
        description: dto.description ?? null,
        status: MissionStatus.PLANNING,
      },
    });

    const crisisVolunteers = await this.prisma.crisisVolunteer.findMany({
      where: { crisisId, status: 'ACCEPTED' },
      include: { user: { include: { volunteerDna: { select: { dnaType: true } } } } },
    });

    const availableDNATypes = [
      ...new Set(
        crisisVolunteers
          .map((v) => v.user.volunteerDna?.dnaType)
          .filter((t): t is NonNullable<typeof t> => t != null)
          .map((t) => String(t)),
      ),
    ];

    let generatedTasks: GeneratedTask[] = [];
    try {
      const res = await fetch(`${this.mlUrl}/mission/generate-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          crisisTitle: crisis.title,
          crisisDescription: crisis.description,
          severity: crisis.severity,
          volunteerCount: crisisVolunteers.length,
          availableDNATypes: availableDNATypes,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      const result = (await res.json()) as { tasks: GeneratedTask[] };
      generatedTasks = result.tasks;
    } catch (err) {
      this.logger.warn(
        `ML task generation unavailable: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    if (generatedTasks.length > 0) {
      await this.prisma.missionTask.createMany({
        data: generatedTasks.map((t) => ({
          missionId: mission.id,
          title: t.title,
          description: t.description,
          priority: t.priority,
          requiredDNA: t.requiredDNA as any,
          status: TaskStatus.PENDING,
        })),
      });
    }

    const tasks = await this.prisma.missionTask.findMany({
      where: { missionId: mission.id },
    });

    for (const volunteer of crisisVolunteers) {
      const dnaType = volunteer.user.volunteerDna?.dnaType;
      if (!dnaType) continue;

      const matchingTask = tasks.find(
        (t) => t.requiredDNA === dnaType && !t.assignedTo,
      );
      if (matchingTask) {
        await this.prisma.missionTask.update({
          where: { id: matchingTask.id },
          data: { assignedTo: volunteer.userId, status: TaskStatus.ASSIGNED },
        });
      }
    }

    this.gateway?.emitToRoom(`crisis:${crisisId}`, 'mission:created', {
      missionId: mission.id,
      title: mission.title,
      crisisId,
    });

    return this.getMissionById(mission.id);
  }

  async generateAIDebrief(missionId: string): Promise<string> {
    const mission = await this.prisma.mission.findUnique({
      where: { id: missionId },
      include: {
        crisis: true,
        tasks: true,
        volunteers: true,
      },
    });
    if (!mission) throw new NotFoundException('Mission not found');

    const tasksCompleted = mission.tasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
    const tasksFailed = mission.tasks.filter((t) => t.status === TaskStatus.BLOCKED).length;

    let hoursSpent = 0;
    for (const vol of mission.volunteers) {
      const entries = await this.prisma.hourEntry.aggregate({
        where: { volunteerId: vol.userId },
        _sum: { hours: true },
      });
      hoursSpent += Number(entries._sum.hours ?? 0);
    }

    let debriefText: string;
    try {
      const res = await fetch(`${this.mlUrl}/mission/debrief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionTitle: mission.title,
          crisisTitle: mission.crisis.title,
          tasksCompleted,
          tasksFailed,
          volunteersCount: mission.volunteers.length,
          hoursSpent,
          severity: mission.crisis.severity,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`ML error: ${res.status}`);
      const result = (await res.json()) as { debrief: string };
      debriefText = result.debrief;
    } catch (err) {
      this.logger.warn(
        `ML debrief unavailable: ${err instanceof Error ? err.message : String(err)}`,
      );
      const total = mission.tasks.length;
      const rate = total > 0 ? Math.round((tasksCompleted / total) * 100) : 0;
      debriefText = [
        `Mission Debrief Report`,
        `Crisis: ${mission.crisis.title}`,
        `Duration: ${hoursSpent} hours with ${mission.volunteers.length} volunteers`,
        `Tasks: ${tasksCompleted}/${total} completed (${rate}% success)`,
      ].join('\n');
    }

    await this.prisma.mission.update({
      where: { id: missionId },
      data: { aiDebrief: debriefText },
    });

    this.gateway?.emitToRoom(`mission:${missionId}`, 'mission:debrief_ready', {
      missionId,
      debrief: debriefText,
    });

    return debriefText;
  }

  async assignVolunteer(missionId: string, userId: string, role?: string) {
    const mission = await this.prisma.mission.findUnique({ where: { id: missionId } });
    if (!mission) throw new NotFoundException('Mission not found');

    const mv = await this.prisma.missionVolunteer.create({
      data: {
        missionId,
        userId,
        role: role ?? null,
      },
      include: { user: { select: { id: true, name: true } } },
    });

    const dnaProfile = await this.dnaService.getDNAProfile(userId);
    if (dnaProfile) {
      const matchingTask = await this.prisma.missionTask.findFirst({
        where: {
          missionId,
          requiredDNA: dnaProfile.dnaType as any,
          assignedTo: null,
        },
      });
      if (matchingTask) {
        await this.prisma.missionTask.update({
          where: { id: matchingTask.id },
          data: { assignedTo: userId, status: TaskStatus.ASSIGNED },
        });
      }
    }

    this.gateway?.emitToRoom(`mission:${missionId}`, 'mission:volunteer_joined', {
      missionId,
      volunteerId: userId,
      volunteerName: mv.user.name,
      role: mv.role,
    });

    return mv;
  }

  async updateTaskStatus(taskId: string, status: TaskStatus) {
    const task = await this.prisma.missionTask.findUnique({ where: { id: taskId } });
    if (!task) throw new NotFoundException('Task not found');

    const updated = await this.prisma.missionTask.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === TaskStatus.COMPLETED ? new Date() : undefined,
      },
    });

    this.gateway?.emitToRoom(`mission:${task.missionId}`, 'mission:task_updated', {
      missionId: task.missionId,
      taskId: updated.id,
      title: updated.title,
      status: updated.status,
    });

    const allTasks = await this.prisma.missionTask.findMany({
      where: { missionId: task.missionId },
    });
    const allDone = allTasks.every(
      (t) => t.status === TaskStatus.COMPLETED || t.status === TaskStatus.BLOCKED,
    );

    if (allDone) {
      const mission = await this.prisma.mission.update({
        where: { id: task.missionId },
        data: { status: MissionStatus.COMPLETED },
        include: { crisis: { select: { id: true, organizationId: true } } },
      });

      this.gateway?.emitToRoom(`mission:${task.missionId}`, 'mission:completed', {
        missionId: mission.id,
        title: mission.title,
      });

      this.gateway?.emitToRoom(`crisis:${mission.crisisId}`, 'mission:completed', {
        missionId: mission.id,
        title: mission.title,
      });

      void this.notifications.sendMissionUpdate(mission.crisisId, mission);
    }

    return updated;
  }

  async getMissionById(id: string) {
    const mission = await this.prisma.mission.findUnique({
      where: { id },
      include: {
        tasks: { orderBy: { priority: 'desc' } },
        volunteers: {
          include: { user: { select: { id: true, name: true, avatar: true } } },
        },
        crisis: { select: { id: true, title: true, severity: true, status: true } },
      },
    });
    if (!mission) throw new NotFoundException('Mission not found');
    return mission;
  }

  async getMissionsByVolunteer(userId: string) {
    return this.prisma.mission.findMany({
      where: {
        volunteers: { some: { userId } },
      },
      include: {
        tasks: { where: { assignedTo: userId }, orderBy: { priority: 'desc' } },
        crisis: { select: { id: true, title: true, severity: true } },
        _count: { select: { tasks: true, volunteers: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
