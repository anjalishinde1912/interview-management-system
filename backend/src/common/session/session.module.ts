import { Global, Module } from '@nestjs/common';
import { SessionService } from './session.service';

/** Global so AuthGuard, RealtimeGateway and the auth feature share one session store. */
@Global()
@Module({
  providers: [SessionService],
  exports: [SessionService],
})
export class SessionModule {}
