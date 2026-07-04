import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { IonicModule } from '@ionic/angular';

import { PageResumenComponent } from './page-resumen.component';
import { SupabaseService } from '../../services/supabase.service';

describe('PageResumenComponent', () => {
  let component: PageResumenComponent;
  let fixture: ComponentFixture<PageResumenComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [IonicModule.forRoot(), PageResumenComponent],
      providers: [
        {
          provide: SupabaseService,
          useValue: {
            getGastos: jasmine.createSpy('getGastos').and.resolveTo([]),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PageResumenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
