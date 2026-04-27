import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server } from 'socket.io';
import type { Socket } from 'socket.io';
import { UserStatus, TaskStatus } from '@prisma/client';
import { ACCESS_TOKEN_COOKIE, readCookie } from '../../common/auth/auth-cookies';
import { PrismaService } from '../prisma/prisma.service';
import { MissionService } from './mission.service';
import { getSocketCorsOptions } from '../../common/websocket/socket-cors';

const USER_ROOM_PREFIX = 'user:';

@WebSocketGateway({ namespace: '/mission', cors: getSocketCorsOptions() })
export class MissionGateway implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(MissionGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly missionService: MissionService,
  ) {}

  afterInit(): void {
    this.missionService.setGateway(this);
  }

  async handleConnection(client: Socket): Promise<void> {
    const token = readCookie(client.handshake.headers.cookie, ACCESS_TOKEN_COOKIE);
    if (!token) {
      client.disconnect();
      return;
    }
    try {
      const payload = this.jwt.verify(token) as { sub?: string };
      if (!payload?.sub) {
        client.disconnect();
        return;
      }
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { status: true },
      });
      if (!user || user.status !== UserStatus.ACTIVE) {
        client.disconnect();
        return;
      }
      (client.data as Record<string, string>).userId = payload.sub;
      await client.join(`${USER_ROOM_PREFIX}${payload.sub}`);
      this.logger.debug(`Mission WS connected: ${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug(
      `Mission WS disconnected: ${(client.data as Record<string, string>).userId ?? 'unknown'}`,
    );
  }

  @SubscribeMessage('mission:join')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { missionId: string },
  ): Promise<void> {
    if (!data?.missionId) return;
    await client.join(`mission:${data.missionId}`);
    this.logger.debug(`User joined mission room: ${data.missionId}`);
  }

  @SubscribeMessage('mission:update_task')
  async handleUpdateTask(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { taskId: string; status: TaskStatus },
  ): Promise<{ ok: boolean; error?: string }> {
    const userId = (client.data as Record<string, string>).userId;
    if (!userId || !data?.taskId || !data?.status) {
      return { ok: false, error: 'Invalid request' };
    }
    try {
      await this.missionService.updateTaskStatus(data.taskId, data.status);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Unknown error' };
    }
  }

  emitToUser(userId: string, event: string, payload: Record<string, unknown>): void {
    this.server.to(`${USER_ROOM_PREFIX}${userId}`).emit(event, payload);
  }

  emitToRoom(room: string, event: string, payload: Record<string, unknown>): void {
    this.server.to(room).emit(event, payload);
  }

  broadcast(event: string, payload: Record<string, unknown>): void {
    this.server.emit(event, payload);
  }
}
