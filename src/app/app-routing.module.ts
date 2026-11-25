import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  {
    path: 'login',
    loadChildren: () => import('./login/login.module').then(m => m.LoginPageModule)
  },
  {
    path: 'home',
    redirectTo: 'tabs/home',
    pathMatch: 'full'
  },
  {
    path: 'tabs',
    loadChildren: () => import('./tabs/tabs.module').then(m => m.TabsPageModule)
  },
  {
    path: 'reports',
    redirectTo: 'tabs/reports',
    pathMatch: 'full'
  },
  {
    path: 'drafts',
    loadChildren: () => import('./drafts/drafts.module').then(m => m.DraftsPageModule)
  },
  {
    path: 'connection',
    loadChildren: () => import('./connection/connection.module').then(m => m.ConnectionPageModule)
  },
  {
    path: 'reports/new',
    loadChildren: () => import('./report-form/report-form.module').then(m => m.ReportFormPageModule)
  },
  {
    path: 'reports/:id/edit',
    loadChildren: () => import('./report-form/report-form.module').then(m => m.ReportFormPageModule)
  },
  {
    path: 'reports/:id',
    loadChildren: () => import('./report-detail/report-detail.module').then(m => m.ReportDetailPageModule)
  },
  {
    path: 'profile',
    redirectTo: 'tabs/profile',
    pathMatch: 'full'
  },
  {
    path: 'help',
    loadChildren: () => import('./help/help.module').then(m => m.HelpPageModule)
  },
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
];

@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule { }
