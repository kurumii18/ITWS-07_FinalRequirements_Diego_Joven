import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { ReportsPageRoutingModule } from './reports-routing.module';
import { ReportsPage } from './reports.page';
@NgModule({ imports: [CommonModule, FormsModule, IonicModule, ReportsPageRoutingModule], declarations: [ReportsPage] })
export class ReportsPageModule {}
