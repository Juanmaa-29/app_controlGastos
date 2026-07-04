import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { IonContent, IonIcon } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  homeOutline, home,
  walletOutline, wallet,
  scanOutline, scan,
  barChartOutline, barChart,
} from 'ionicons/icons';

interface Tab {
  label: string;
  icon: string;
  iconActive: string;
  route: string;
}

@Component({
  selector: 'app-tabs',
  templateUrl: './tab.component.html',
  styleUrls:  ['./tab.component.scss'],
  standalone: true,
  imports: [CommonModule, RouterModule, IonIcon],
})
export class TabsComponent {

  tabs: Tab[] = [
    {
      label:      'Inicio',
      icon:       'home-outline',
      iconActive: 'home',
      route:      '/tabs/inicio',
    },
    {
      label:      'Gastos',
      icon:       'wallet-outline',
      iconActive: 'wallet',
      route:      '/tabs/gastos',
    },
    {
      label:      'Escanear',
      icon:       'scan-outline',
      iconActive: 'scan',
      route:      '/tabs/escanear',
    },
    {
      label:      'Resumen',
      icon:       'bar-chart-outline',
      iconActive: 'bar-chart',
      route:      '/tabs/resumen',
    },
  ];

  constructor(private router: Router) {
    addIcons({
      homeOutline, home,
      walletOutline, wallet,
      scanOutline, scan,
      barChartOutline, barChart,
    });
  }

  isActive(route: string): boolean {
    return this.router.url === route ||
           this.router.url.startsWith(route);
  }

  navigate(route: string): void {
    this.router.navigate([route]);
  }
}
