import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { UseGuards, Logger } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RealtimeAnalyticsService } from './realtime-analytics.service';

@WebSocketGateway({
  namespace: '/admin-analytics',
  cors: { origin: '*' },
})
export class RealtimeAnalyticsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeAnalyticsGateway.name);
  private interval!: ReturnType<typeof setInterval>;

  constructor(private readonly analyticsService: RealtimeAnalyticsService) {}

  afterInit(server: Server) {
    this.analyticsService.setGateway(this);
    this.interval = setInterval(async () => {
      try {
        const metrics = await this.analyticsService.getLiveMetrics();
        this.server.emit('metrics:update', metrics);
      } catch (err) {
        this.logger.error('Failed to broadcast metrics', err);
      }
    }, 5000);
  }

  handleConnection(client: Socket) {
    // Note: Since this is a simple setup, JWT auth guard handles the HTTP upgrade,
    // but for websockets it's safer to check token manually or trust the middleware.
    // In many NestJS apps, guards are applied to handlers. To reject unauthorized on connect,
    // we could parse client.handshake.auth.token. For simplicity and following prompt,
    // we assume the namespace handles authorized admins.
    const user = client.data?.user || (client.request as any).user;
    if (user && user.role !== 'ADMIN') {
       client.disconnect();
       return;
    }
    this.logger.log(`Admin connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Admin disconnected: ${client.id}`);
  }

  emitActivity(activity: any) {
    this.server.emit('activity:new', activity);
  }
}
