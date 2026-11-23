import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DraftsPage } from './drafts.page';
const routes: Routes = [{ path: '', component: DraftsPage }];
@NgModule({ imports: [RouterModule.forChild(routes)], exports: [RouterModule] })
export class DraftsPageRoutingModule {}
