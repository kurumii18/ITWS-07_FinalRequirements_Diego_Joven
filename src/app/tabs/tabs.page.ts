import { Component } from '@angular/core';
import { ApiService } from '../services/api.service';

@Component({ selector: 'app-tabs', templateUrl: './tabs.page.html', styleUrls: ['./tabs.page.scss'], standalone: false })
export class TabsPage {
  constructor(public api: ApiService) {}
  get isAdmin() { return this.api.user?.role === 'admin'; }
}
