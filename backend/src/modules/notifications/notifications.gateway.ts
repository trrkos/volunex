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
import { PrismaService } from '../prisma/prisma.service';
import { EventBusService } from '../../common/event-bus/event-bus.service';
import type { NotificationResponse } from './notifications.service';

const NOTIFICATIONS_NAMESPACE = '/notifications';
const USER_ROOM_PREFIX = 'user:';

@WebSocketGateway({
  namespace: NOTIFICATIONS_NAMESPACE,
  cors: { origin: '*' },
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
  }

  async handleConnection(client: Socket) {
    const token =
      (client.handshake.auth?.token as string) ||
      (client.handshake.query?.token as string) ||
      '';
    if (!token) {
      this.logger.warn('Notifications connection without token');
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
      this.logger.warn('Notifications connection invalid token');
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug('Notifications disconnected');
    void client;
  }
}
