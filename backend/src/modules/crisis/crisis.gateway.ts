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
import { UserStatus } from '@prisma/client';
import { ACCESS_TOKEN_COOKIE, readCookie } from '../../common/auth/auth-cookies';
import { PrismaService } from '../prisma/prisma.service';
import { CrisisService } from './crisis.service';
import { getSocketCorsOptions } from '../../common/websocket/socket-cors';

const USER_ROOM_PREFIX = 'user:';

@WebSocketGateway({ namespace: '/crisis', cors: getSocketCorsOptions() })
export class CrisisGateway implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(CrisisGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly crisisService: CrisisService,
  ) {}

  afterInit(): void {
    this.crisisService.setGateway(this);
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
      this.logger.debug(`Crisis WS connected: ${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket): void {
    this.logger.debug(`Crisis WS disconnected: ${(client.data as Record<string, string>).userId ?? 'unknown'}`);
  }

  @SubscribeMessage('crisis:join-room')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { crisisId: string },
  ): Promise<void> {
    if (!data?.crisisId) return;
    await client.join(`crisis:${data.crisisId}`);
    this.logger.debug(`User joined crisis room: ${data.crisisId}`);
  }

  @SubscribeMessage('crisis:respond')
  async handleRespond(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { crisisId: string; accept: boolean },
  ): Promise<{ ok: boolean; error?: string }> {
    const userId = (client.data as Record<string, string>).userId;
    if (!userId || !data?.crisisId) {
      return { ok: false, error: 'Invalid request' };
    }
    try {
      await this.crisisService.respondToCrisis(data.crisisId, userId, data.accept);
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
