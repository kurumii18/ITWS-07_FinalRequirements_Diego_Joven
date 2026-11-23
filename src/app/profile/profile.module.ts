import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { IonicModule } from '@ionic/angular/lazy';
import { ProfilePageRoutingModule } from './profile-routing.module';
import { ProfilePage } from './profile.page';
@NgModule({ imports: [CommonModule, IonicModule, ProfilePageRoutingModule], declarations: [ProfilePage] })
export class ProfilePageModule {}
