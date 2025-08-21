/*
https://docs.nestjs.com/modules
*/

import { Module } from '@nestjs/common';
import { DataBaseService } from './database.service';

@Module({
    imports: [],
    controllers: [],
    providers: [
        DataBaseService
    ],
    exports:[
        DataBaseService
    ]
})
export class DataBaseModule {}
