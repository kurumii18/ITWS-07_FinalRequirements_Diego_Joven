import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { DraftsPageRoutingModule } from './drafts-routing.module';
import { DraftsPage } from './drafts.page';
@NgModule({ imports: [CommonModule, IonicModule, DraftsPageRoutingModule], declarations: [DraftsPage] })
export class DraftsPageModule {}
