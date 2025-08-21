import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { DataBaseService } from './database/database.service';

@Controller()
export class AppController {
  constructor(
    @InjectRedis() private readonly redis: Redis,
    private db: DataBaseService,
  ) {}

  @Get()
  async getUsers() {
    try {
      const dataCache = await this.redis.get('app:users');
      if (dataCache) {
        console.log('Cache hit for users list');
        return JSON.parse(dataCache);
      }

      console.log('Cache miss for users list');
      const users = await this.db.user.findMany();
      await this.redis.set('app:users', JSON.stringify(users), 'EX', 3600); // 1 hora
      return users;
    } catch (error) {
      console.error('Redis error in getUsers:', error);
      const users = await this.db.user.findMany();
      return users;
    }
  }

  @Post()
  async createUser(@Body('name') name: string) {
    if (!name) throw new BadRequestException('Name is required');

    const user = await this.db.user.create({
      data: { name },
    });

    try {
      // Atualizar cache incrementalmente
      const dataCache = await this.redis.get('app:users');
      let users = dataCache ? JSON.parse(dataCache) : [];
      users.push(user);
      await this.redis.set('app:users', JSON.stringify(users), 'EX', 3600);
      // Opcional: armazenar usuário individual no cache
      await this.redis.set(`app:user:${user.id}`, JSON.stringify(user), 'EX', 900); // 15 minutos
    } catch (error) {
      console.error('Redis error in createUser:', error);
      // Não falha a operação, apenas loga o erro
    }

    return user;
  }

  @Delete(':uuid')
  async delete(@Param('uuid') uuid: string) {
    const user = await this.db.user.findUnique({
      where: { id: uuid },
    });

    if (!user) throw new NotFoundException('User not found');

    await this.db.user.delete({
      where: { id: uuid },
    });

    try {
      // Atualizar cache incrementalmente
      const dataCache = await this.redis.get('app:users');
      if (dataCache) {
        let users = JSON.parse(dataCache);
        users = users.filter((u: {id: string, name: string}) => u.id !== uuid);
        await this.redis.set('app:users', JSON.stringify(users), 'EX', 3600);
      }

      // Usar pipeline para deletar chaves
      const pipeline = this.redis.pipeline();
      pipeline.del(`app:user:${uuid}`);
      await pipeline.exec();
    } catch (error) {
      console.error('Redis error in delete:', error);
      // Não falha a operação, apenas loga o erro
    }

    return { message: 'User deleted successfully' };
  }

  @Patch(':uuid')
  async update(@Body('name') name: string, @Param('uuid') uuid: string) {
    if (!name) throw new BadRequestException('Name is required');

    const user = await this.db.user.findUnique({
      where: { id: uuid },
    });

    if (!user) throw new NotFoundException('User not found');

    const userUpdate = await this.db.user.update({
      data: { name },
      where: { id: uuid },
    });

    try {
      // Atualizar cache incrementalmente
      const dataCache = await this.redis.get('app:users');
      if (dataCache) {
        let users = JSON.parse(dataCache);
        users = users.map((u: {id: string, name: string}) => (u.id === uuid ? userUpdate : u));
        await this.redis.set('app:users', JSON.stringify(users), 'EX', 3600);
      }

      // Atualizar cache do usuário individual
      const pipeline = this.redis.pipeline();
      pipeline.set(`app:user:${uuid}`, JSON.stringify(userUpdate), 'EX', 900); // 15 minutos
      await pipeline.exec();
    } catch (error) {
      console.error('Redis error in update:', error);
      // Não falha a operação, apenas loga o erro
    }

    return userUpdate;
  }

  @Get(':uuid')
  async getUser(@Param('uuid') uuid: string) {
    try {
      const cacheUser = await this.redis.get(`app:user:${uuid}`);
      if (cacheUser) {
        console.log(`Cache hit for user: ${uuid}`);
        return JSON.parse(cacheUser);
      }

      console.log(`Cache miss for user: ${uuid}`);
      const user = await this.db.user.findUnique({
        where: { id: uuid },
      });

      if (!user) throw new NotFoundException('User not found');

      await this.redis.set(`app:user:${uuid}`, JSON.stringify(user), 'EX', 900); // 15 minutos
      return user;
    } catch (error) {
      console.error('Redis error in getUser:', error);
      const user = await this.db.user.findUnique({
        where: { id: uuid },
      });
      if (!user) throw new NotFoundException('User not found');
      return user;
    }
  }
}