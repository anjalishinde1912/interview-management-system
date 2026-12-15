import { Logger } from '@nestjs/common';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Role } from '@prisma/client';
import type { Server, Socket } from 'socket.io';
import { readCookie, SESSION_COOKIE, SessionService } from '../session/session.service';

/**
 * Single Socket.IO gateway. Features push live updates through it instead of opening their own.
 * Rooms: `user:{id}` (personal notifications) and `role:{ROLE}` (dashboards, banners).
 * Connections are authenticated from the same httpOnly session cookie as HTTP requests.
 */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayConnection {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(private readonly sessions: SessionService) {}

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token = readCookie(client.handshake.headers.cookie, SESSION_COOKIE);
      const result = await this.sessions.check(token);
      // Users without a role get no live updates (they can only see "No access yet").
      if (result.status !== 'ok' || !result.user.role) {
        client.disconnect(true);
        return;
      }
      await client.join([`user:${result.user.id}`, `role:${result.user.role}`]);
    } catch (error) {
      this.logger.warn(`Socket auth failed: ${(error as Error).message}`);
      client.disconnect(true);
    }
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server.to(`user:${userId}`).emit(event, payload);
  }

  emitToRoles(roles: Role[], event: string, payload: unknown): void {
    this.server.to(roles.map((r) => `role:${r}`)).emit(event, payload);
  }

  /**
   * Closes a user's open connections, e.g. after deactivation or a role change.
   * The client reconnects (if still allowed) and joins the rooms for its new role.
   */
  disconnectUser(userId: string): void {
    this.server.in(`user:${userId}`).disconnectSockets(true);
  }
}
