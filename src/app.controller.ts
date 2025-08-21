import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { DataBaseService } from './database/database.service';



@Controller()
export class AppController {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    private db: DataBaseService
  ) { }

  @Get()
  async getHello() {
    const dataCache = await this.redis.get("users");

    if (dataCache) {
      console.log("Cache hit");
      return JSON.parse(dataCache);
    }

    console.log("Cache miss");
    const users = await this.db.user.findMany()
    await this.redis.set("users", JSON.stringify(users), "EX", 3600);
    return users;
  }

  @Post()
  async createUser(@Body("name") name: string) {
    if (!name) throw new BadRequestException("name");
    const user = await this.db.user.create({
      data: { name }
    });
  
    const dataCache = await this.redis.get("users");
    let users = dataCache ? JSON.parse(dataCache) : [];
    users.push(user);
    await this.redis.set("users", JSON.stringify(users), "EX", 3600);
  
    return user;
  }

  @Delete(":uuid")
  async delete(
    @Param("uuid") uuid: string
  ) {
    const user = await this.db.user.findUnique({
      where: {
        id: uuid
      }
    })

    if (!user) throw new NotFoundException("user notFound")
    await this.redis.del("users")
    await this.redis.del(`user:${uuid}`)
    return await this.db.user.delete({
      where: {
        id: uuid
      }
    })
  }

  @Patch(":uuid")
  async update(
    @Body("name") name: string,
    @Param("uuid") uuid: string
  ) {
    if (!name) throw new BadRequestException("name")
    const user = await this.db.user.findUnique({
      where: {
        id: uuid
      }
    })

    if (!user) throw new NotFoundException("user notFound")
    const userUpdate = await this.db.user.update({
      data: {
        name
      },
      where: {
        id: uuid
      }
    })
    await this.redis.del("users")
    await this.redis.del(`user:${userUpdate.id}`)
    return
  }

  @Get(":uuid")
  async getUser(@Param("uuid") uuid: string) {
    const cacheUser = await this.redis.hgetall(`user:${uuid}`);
    if (Object.keys(cacheUser).length > 0) {
      console.log("Cache hit");
      return cacheUser; 
    }
  
    const user = await this.db.user.findUnique({ where: { id: uuid } });
    if (!user) throw new NotFoundException("user notFound");
  
    console.log("Cache miss");
    await this.redis.hset(`user:${uuid}`, { id: user.id, name: user.name });
    await this.redis.expire(`user:${uuid}`, 900); // 15 minutos
    return user;
  }
}
