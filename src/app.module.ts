import { DataBaseService } from './database/database.service';
import { DataBaseModule } from './database/database.module';
import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RedisModule } from '@nestjs-modules/ioredis';
@Module({
  imports: [
    DataBaseModule,
    RedisModule.forRoot({
      type: 'single',
      options: {
        host: 'localhost',
        port: 6379,
        password: 'Deezycheezy@2',
      },
    })
  ],
  controllers: [AppController],
  providers: [ AppService],
})
export class AppModule { }
