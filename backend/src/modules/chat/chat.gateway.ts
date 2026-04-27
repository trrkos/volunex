import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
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
import { getSocketCorsOptions } from '../../common/websocket/socket-cors';

/**
 * Chat WebSocket (Socket.IO).
 * URL: ws://<host>:<port>/chat (or same path with wss).
 * Auth: JWT access token from HttpOnly cookie.
 * Events from client: join(conversationId), typing(conversationId).
 * Events to client: message:new(messagePayload), typing({ userId, conversationId }).
 */
const CHAT_NAMESPACE = '/chat';
const ROOM_PREFIX = 'conversation:';

export interface MessageNewPayload {
  id: string;
  senderId: string;
  text: string;
  timestamp: string;
  isSystem?: boolean;
}

@WebSocketGateway({
  namespace: CHAT_NAMESPACE,
  cors: getSocketCorsOptions(),
})
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly eventBus: EventBusService,
  ) {}

  onModuleInit() {
    this.eventBus.subscribe('chat.message.created', (payload: unknown) => {
      const p = payload as { conversationId: string; message: MessageNewPayload };
      const room = `${ROOM_PREFIX}${p.conversationId}`;
      this.server.to(room).emit('message:new', p.message);
    });
  }

  async handleConnection(client: Socket) {
    const token = readCookie(client.handshake.headers.cookie, ACCESS_TOKEN_COOKIE);
    if (!token) {
      this.logger.warn('Chat connection without auth cookie');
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
        this.logger.warn(`Chat connection rejected: user ${payload.sub} not active`);
        client.disconnect();
        return;
      }
      (client.data as { userId: string }).userId = payload.sub;
      this.logger.debug(`Chat connected: ${payload.sub}`);
    } catch {
      this.logger.warn('Chat connection invalid auth cookie');
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.debug('Chat disconnected');
    void client;
  }

  @SubscribeMessage('join')
  async handleJoin(client: Socket, conversationId: string) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !conversationId) return;

    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (!conv || (conv.volunteerId !== userId && conv.organizerId !== userId)) {
      return;
    }
    const room = `${ROOM_PREFIX}${conversationId}`;
    await client.join(room);
  }

  @SubscribeMessage('typing')
  handleTyping(client: Socket, conversationId: string) {
    const userId = (client.data as { userId?: string }).userId;
    if (!userId || !conversationId) return;
    const room = `${ROOM_PREFIX}${conversationId}`;
    client.to(room).emit('typing', { userId, conversationId });
  }
}
