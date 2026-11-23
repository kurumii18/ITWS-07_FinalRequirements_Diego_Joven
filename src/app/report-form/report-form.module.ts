import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { ReportFormPageRoutingModule } from './report-form-routing.module';
import { ReportFormPage } from './report-form.page';
@NgModule({ imports: [CommonModule, FormsModule, IonicModule, ReportFormPageRoutingModule], declarations: [ReportFormPage] })
export class ReportFormPageModule {}
