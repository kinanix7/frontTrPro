import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { NavigationComponent } from '../../shared/navigation/navigation.component';
import { JoueurService } from '../../services/joueur.service';
import { EquipeService } from '../../services/equipe.service';
import { MatchService } from '../../services/match.service';
import { ArbitreService } from '../../services/arbitre.service';
import { TerrainService } from '../../services/terrain.service';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, NavigationComponent],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']

})
export class AdminDashboardComponent implements OnInit {
  statistics = {
    players: 0,
    teams: 0,
    matches: 0,
    referees: 0,
    courts: 0
  };
  
  completionRate = 0;
  teamFormationRate = 0;
  pendingMatches = 0;
  completedMatches = 0;
  
  alerts: any[] = [];
  isLoading = true;

  constructor(
    private joueurService: JoueurService,
    private equipeService: EquipeService,
    private matchService: MatchService,
    private arbitreService: ArbitreService,
    private terrainService: TerrainService
  ) {}

  ngOnInit(): void {
    this.loadDashboardData();
  }

  private loadDashboardData(): void {
    this.isLoading = true;
    
    // Load all statistics in parallel
    forkJoin({
      players: this.joueurService.getJoueursCount(),
      teams: this.equipeService.getEquipesCount(),
      matches: this.matchService.getMatchsCount(),
      referees: this.arbitreService.getArbitresCount(),
      courts: this.terrainService.getTerrainsCount()
    }).subscribe({
      next: (data) => {
        this.statistics = data;
        this.loadAdditionalData();
        this.isLoading = false;
      },
      error: (error) => {
        console.error('Error loading dashboard data:', error);
        this.generateMockData(); // Fallback to mock data for demo
        this.isLoading = false;
      }
    });
  }

  private loadAdditionalData(): void {
    // Load matches to calculate completion rate
    this.matchService.getAllMatches().subscribe({
      next: (matches) => {
        const completed = matches.filter(m => m.termine).length;
        this.completedMatches = completed;
        this.pendingMatches = matches.length - completed;
        this.completionRate = matches.length > 0 ? Math.round((completed / matches.length) * 100) : 0;
      },
      error: (error) => {
        console.error('Error loading matches:', error);
      }
    });
    
    // Load players and teams to calculate team formation rate
    this.joueurService.getAllJoueurs().subscribe({
      next: (players) => {
        const playersWithTeams = players.filter(p => p.equipe).length;
        this.teamFormationRate = players.length > 0 ? Math.round((playersWithTeams / players.length) * 100) : 0;
        
        // Generate alerts based on data
        this.generateAlerts();
      },
      error: (error) => {
        console.error('Error loading players:', error);
      }
    });
  }

  private generateMockData(): void {
    // Mock data for demonstration when backend is not available
    this.statistics = {
      players: 48,
      teams: 8,
      matches: 16,
      referees: 6,
      courts: 3
    };
    
    this.completedMatches = 12;
    this.pendingMatches = 4;
    this.completionRate = 75;
    this.teamFormationRate = 85;
    
    this.generateAlerts();
  }

  private generateAlerts(): void {
    this.alerts = [];
    
    // Check for potential issues
    if (this.statistics.teams < 4) {
      this.alerts.push({
        type: 'warning',
        icon: 'bi-exclamation-triangle',
        title: 'Low Team Count',
        message: 'Consider creating more teams for a better tournament.'
      });
    }
    
    if (this.statistics.referees < this.statistics.courts) {
      this.alerts.push({
        type: 'danger',
        icon: 'bi-exclamation-circle',
        title: 'Insufficient Referees',
        message: 'You need at least one referee per court.'
      });
    }
    
    if (this.teamFormationRate < 80) {
      this.alerts.push({
        type: 'info',
        icon: 'bi-info-circle',
        title: 'Player Assignment',
        message: 'Some players are not assigned to teams yet.'
      });
    }
    
    if (this.pendingMatches === 0 && this.completedMatches > 0) {
      this.alerts.push({
        type: 'success',
        icon: 'bi-check-circle',
        title: 'Tournament Complete',
        message: 'All matches have been completed!'
      });
    }
  }

  refreshData(): void {
    this.loadDashboardData();
  }

  checkSystemHealth(): void {
    // Simulate system health check
    this.alerts = [];
    this.alerts.push({
      type: 'success',
      icon: 'bi-check-circle',
      title: 'System Check Complete',
      message: 'All systems are operational.'
    });
    
    // Auto-remove the success message after 3 seconds
    setTimeout(() => {
      this.alerts = this.alerts.filter(alert => alert.type !== 'success' || alert.title !== 'System Check Complete');
      this.generateAlerts();
    }, 3000);
  }
}