import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Server } from 'socket.io';
import type { Socket } from 'socket.io';
import { UserStatus } from '@prisma/client';
import { ACCESS_TOKEN_COOKIE, readCookie } from '../../common/auth/auth-cookies';
import { PrismaService } from '../prisma/prisma.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import type { NotificationResponse } from './notifications.service';
import { getSocketCorsOptions } from '../../common/websocket/socket-cors';

const NOTIFICATIONS_NAMESPACE = '/notifications';
const USER_ROOM_PREFIX = 'user:';

@WebSocketGateway({
  namespace: NOTIFICATIONS_NAMESPACE,
  cors: getSocketCorsOptions(),
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe('notification.created', (payload: unknown) => {
      const p = payload as { userId: string; notification: NotificationResponse };
      const room = `${USER_ROOM_PREFIX}${p.userId}`;
      this.server.to(room).emit('notification:new', p.notification);
    });
    this.eventBus.subscribe('streak.updated', (payload: unknown) => {
      const p = payload as {
        userId: string;
        currentStreak: number;
        longestStreak: number;
        milestone: number | null;
      };
      const room = `${USER_ROOM_PREFIX}${p.userId}`;
      this.server.to(room).emit('streak:updated', {
        currentStreak: p.currentStreak,
        longestStreak: p.longestStreak,
        milestone: p.milestone,
      });
    });
    this.eventBus.subscribe('streak.lost', (payload: unknown) => {
      const p = payload as { userId: string; previousStreak: number };
      const room = `${USER_ROOM_PREFIX}${p.userId}`;
      this.server.to(room).emit('streak:lost', {
        previousStreak: p.previousStreak,
      });
    });

    this.eventBus.subscribe('crisis.alert', (payload: unknown) => {
      const p = payload as {
        userId: string;
        message: string;
        crisisId: string;
        severity: string;
      };
      const room = `${USER_ROOM_PREFIX}${p.userId}`;
      this.server.to(room).emit('notification', {
        type: 'CRISIS_ALERT',
        title: 'Crisis Response Needed!',
        body: p.message,
        data: { crisisId: p.crisisId, severity: p.severity },
        urgent: true,
      });
    });

    this.eventBus.subscribe('mission.update', (payload: unknown) => {
      const p = payload as {
        crisisId: string;
        message: string;
        missionId: string;
      };
      const room = `crisis_${p.crisisId}`;
      this.server.to(room).emit('notification', {
        type: 'MISSION_UPDATE',
        title: 'Mission Update',
        body: p.message,
        data: { missionId: p.missionId },
      });
    });
  }

  async handleConnection(client: Socket) {
    const token = readCookie(client.handshake.headers.cookie, ACCESS_TOKEN_COOKIE);
    if (!token) {
      this.logger.warn('Notifications connection without auth cookie');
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
        this.logger.warn(`Notifications connection rejected: user ${payload.sub} not active`);
        client.disconnect();
        return;
      }
      (client.data as { userId: string }).userId = payload.sub;
      const room = `${USER_ROOM_PREFIX}${payload.sub}`;
      await client.join(room);
      this.logger.debug(`Notifications connected: ${payload.sub}`);
    } catch {
      this.logger.warn('Notifications connection invalid auth cookie');
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug('Notifications disconnected');
    void client;
  }
}
