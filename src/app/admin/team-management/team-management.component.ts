import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NavigationComponent } from '../../shared/navigation/navigation.component';
import { EquipeService } from '../../services/equipe.service';
import { JoueurService } from '../../services/joueur.service';
import { Equipe, Joueur, TypeJoueur, EquipeWithPlayersDto, JoueurWithTeamDto } from '../../models/tournament.model';

declare var bootstrap: any;

@Component({
  selector: 'app-team-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavigationComponent],
  templateUrl: './team-management.component.html',
  styleUrls: ['./team-management.component.css']
})
export class TeamManagementComponent implements OnInit {
  @ViewChild('teamModal') teamModal!: ElementRef;
  
  teams: EquipeWithPlayersDto[] = [];
  allPlayers: JoueurWithTeamDto[] = [];
  availablePlayers: JoueurWithTeamDto[] = [];
  
  currentTeam: Partial<EquipeWithPlayersDto> = {};
  selectedTeam: EquipeWithPlayersDto | null = null;
  
  isLoading = true;
  isSaving = false;
  isEditMode = false;
  
  // Success message handling
  successMessage = '';
  showSuccess = false;
  
  // Error message handling
  errorMessage = '';
  showError = false;

  constructor(
    private equipeService: EquipeService,
    private joueurService: JoueurService
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  refreshData(): void {
    this.loadData();
    this.showSuccessMessage('Data refreshed successfully!');
  }

  /**
   * Ensures a team object has properly initialized properties
   */
  private ensureTeamProperties(team: Partial<EquipeWithPlayersDto>): EquipeWithPlayersDto {
    return {
      id: team.id || 0, // Keep existing ID or 0 for display purposes
      nom: team.nom || '',
      joueurs: team.joueurs || [],
      nbVictoires: team.nbVictoires || 0,
      nbDefaites: team.nbDefaites || 0,
      points: team.points || 0,
      poule: team.poule
    };
  }

  private loadData(): void {
    this.isLoading = true;
    
    // Clear any existing messages
    this.showSuccess = false;
    this.showError = false;
    
    // Load teams and players
    Promise.all([
      this.equipeService.getAllEquipes().toPromise(),
      this.joueurService.getAllJoueurs().toPromise()
    ]).then(([teams, players]) => {
      // Ensure all teams have initialized properties
      this.teams = (teams || []).map(team => this.ensureTeamProperties(team));
      this.allPlayers = players || [];
      
      // Debug log to see the structure of player data
      console.log('Loaded players:', this.allPlayers);
      console.log('Loaded teams:', this.teams);
      
      this.updateAvailablePlayers();
      this.isLoading = false;
    }).catch(error => {
      console.error('Error loading data:', error);
      this.showErrorMessage('Failed to load data. Please try again.');
      this.loadMockData();
      this.isLoading = false;
    });
  }

  /**
   * Check if a player is unassigned (not part of any team)
   */
  private isPlayerUnassigned(player: JoueurWithTeamDto): boolean {
    // A player is unassigned if equipe property is null, undefined, or falsy
    return !player.equipe;
  }

  private updateAvailablePlayers(): void {
    // Filter to show only players that are not assigned to any team
    this.availablePlayers = this.allPlayers.filter(player => 
      this.isPlayerUnassigned(player)
    );
    
    // Debug log to see available players
    console.log('Available players:', this.availablePlayers);
  }

  private loadMockData(): void {
    // Mock data for demonstration
    this.teams = [
      {
        id: 1,
        nom: 'Warriors',
        joueurs: [
          { id: 1, nom: 'John Doe', role: 'Point Guard', type: TypeJoueur.ELEVE, equipe: { id: 1, nom: 'Warriors' } },
          { id: 2, nom: 'Jane Smith', role: 'Center', type: TypeJoueur.PROFESSEUR, equipe: { id: 1, nom: 'Warriors' } }
        ],
        nbVictoires: 5,
        nbDefaites: 2,
        points: 15
      },
      {
        id: 2,
        nom: 'Lakers',
        joueurs: [],
        nbVictoires: 0,
        nbDefaites: 0,
        points: 0
      }
    ];
    
    this.allPlayers = [
      { id: 3, nom: 'Mike Johnson', role: 'Forward', type: TypeJoueur.ELEVE, equipe: undefined },
      { id: 4, nom: 'Sarah Wilson', role: 'Guard', type: TypeJoueur.PROFESSEUR, equipe: undefined }
    ];
    
    this.updateAvailablePlayers();
  }

  openCreateModal(): void {
    this.isEditMode = false;
    this.currentTeam = this.ensureTeamProperties({
      nom: ''
    });
  }

  openEditModal(team: EquipeWithPlayersDto): void {
    this.isEditMode = true;
    this.currentTeam = this.ensureTeamProperties(team);
  }

  openPlayersModal(team: EquipeWithPlayersDto): void {
    this.selectedTeam = team;
    // Refresh data to ensure we have the most up-to-date information
    this.loadData();
  }

  saveTeam(): void {
    if (!this.currentTeam.nom) {
      return;
    }
    
    this.isSaving = true;
    
    // Prepare team for saving
    const teamToSave = this.ensureTeamProperties(this.currentTeam);
    
    // For new teams, remove the ID to let the backend handle it
    if (!this.isEditMode || teamToSave.id === 0) {
      delete (teamToSave as any).id;
    }
    
    const operation = this.isEditMode && this.currentTeam.id && this.currentTeam.id > 0
      ? this.equipeService.updateEquipe(this.currentTeam.id, teamToSave as any)
      : this.equipeService.createEquipe(teamToSave as any);
    
    operation.subscribe({
      next: (team) => {
        // Ensure the returned team has properly initialized properties
        const savedTeam = this.ensureTeamProperties(team);
        
        if (this.isEditMode && this.currentTeam.id && this.currentTeam.id > 0) {
          const index = this.teams.findIndex(t => t.id === savedTeam.id);
          if (index !== -1) {
            this.teams[index] = savedTeam;
          }
        } else {
          this.teams.push(savedTeam);
        }
        
        // Refresh all data to ensure consistency
        this.loadData();
        this.isSaving = false;
        this.currentTeam = {};
        this.handleSaveSuccess();
      },
      error: (error) => {
        console.error('Error saving team:', error);
        this.isSaving = false;
        
        // Show user-friendly error message
        if (error.status === 400) {
          this.showErrorMessage('Validation Error: ' + (error.error || 'Invalid team data'));
        } else if (error.status === 404) {
          this.showErrorMessage('Team not found');
        } else {
          this.showErrorMessage('Error saving team. Please try again.');
        }
      }
    });
  }

  deleteTeam(team: EquipeWithPlayersDto): void {
    if (confirm(`Are you sure you want to delete team "${team.nom}"? This will unassign all players from the team.`)) {
      this.equipeService.deleteEquipe(team.id).subscribe({
        next: () => {
          this.teams = this.teams.filter(t => t.id !== team.id);
          // Refresh all data to ensure consistency
          this.loadData();
          this.showSuccessMessage(`Team "${team.nom}" deleted successfully!`);
        },
        error: (error) => {
          console.error('Error deleting team:', error);
          
          // Extract error message from different possible formats
          let errorMessage = 'Failed to delete team. Please try again.';
          if (error.error) {
            if (typeof error.error === 'string') {
              errorMessage = error.error;
            } else if (error.error.message) {
              errorMessage = error.error.message;
            }
          } else if (error.message) {
            errorMessage = error.message;
          }
          
          this.showErrorMessage(errorMessage);
        }
      });
    }
  }

  addPlayerToTeam(player: JoueurWithTeamDto): void {
    if (!this.selectedTeam) {
      this.showErrorMessage('No team selected');
      return;
    }
    
    if (!this.canAddPlayerToTeam()) {
      this.showErrorMessage('Cannot add player to team. Team may be full (maximum 8 players).');
      return;
    }
    
    // Call the API to add player to team
    this.equipeService.addPlayerToTeam(this.selectedTeam.id, player.id).subscribe({
      next: (updatedTeam) => {
        // Update the team in the local array
        const teamIndex = this.teams.findIndex(t => t.id === this.selectedTeam!.id);
        if (teamIndex !== -1) {
          this.teams[teamIndex] = this.ensureTeamProperties(updatedTeam);
          this.selectedTeam = this.teams[teamIndex];
        }
        
        // Refresh all data to ensure consistency
        this.loadData();
        
        this.showSuccessMessage(`Player ${player.nom} added to team ${updatedTeam.nom} successfully!`);
      },
      error: (error) => {
        console.error('Error adding player to team:', error);
        
        // Extract error message from different possible formats
        let errorMessage = 'Failed to add player to team. Please try again.';
        if (error.error) {
          if (typeof error.error === 'string') {
            errorMessage = error.error;
          } else if (error.error.message) {
            errorMessage = error.error.message;
          }
        } else if (error.message) {
          errorMessage = error.message;
        }
        
        this.showErrorMessage(errorMessage);
      }
    });
  }

  removePlayerFromTeam(player: JoueurWithTeamDto): void {
    if (!this.selectedTeam) {
      this.showErrorMessage('No team selected');
      return;
    }
    
    // Call the API to remove player from team
    this.equipeService.removePlayerFromTeam(this.selectedTeam.id, player.id).subscribe({
      next: (updatedTeam) => {
        // Update the team in the local array
        const teamIndex = this.teams.findIndex(t => t.id === this.selectedTeam!.id);
        if (teamIndex !== -1) {
          this.teams[teamIndex] = this.ensureTeamProperties(updatedTeam);
          this.selectedTeam = this.teams[teamIndex];
        }
        
        // Refresh all data to ensure consistency
        this.loadData();
        
        this.showSuccessMessage(`Player ${player.nom} removed from team ${updatedTeam.nom} successfully!`);
      },
      error: (error) => {
        console.error('Error removing player from team:', error);
        
        // Extract error message from different possible formats
        let errorMessage = 'Failed to remove player from team. Please try again.';
        if (error.error) {
          if (typeof error.error === 'string') {
            errorMessage = error.error;
          } else if (error.error.message) {
            errorMessage = error.error.message;
          }
        } else if (error.message) {
          errorMessage = error.message;
        }
        
        this.showErrorMessage(errorMessage);
      }
    });
  }

  canAddPlayerToTeam(): boolean {
    // Check if we have a selected team and if it has less than 8 players
    if (!this.selectedTeam) {
      return false;
    }
    
    // Count players in the selected team
    const playerCount = this.selectedTeam.joueurs ? this.selectedTeam.joueurs.length : 0;
    return playerCount < 8;
  }
  
  canAddSpecificPlayerToTeam(player: JoueurWithTeamDto): boolean {
    // Check if we can add any player to the team
    if (!this.canAddPlayerToTeam()) {
      return false;
    }
    
    // Check if this specific player is already assigned to this team
    if (!this.isPlayerUnassigned(player) && player.equipe && player.equipe.id === this.selectedTeam?.id) {
      return false;
    }
    
    return true;
  }

  isValidTeam(team: EquipeWithPlayersDto): boolean {
    // A valid team should have a name and between 5-8 players
    if (!team.nom || team.nom.trim().length === 0) {
      return false;
    }
    
    const playerCount = team.joueurs ? team.joueurs.length : 0;
    return playerCount >= 5 && playerCount <= 8;
  }

  getTeamValidationMessage(team: EquipeWithPlayersDto): string {
    if (!team.nom || team.nom.trim().length === 0) {
      return "Team name is required";
    }
    
    const playerCount = team.joueurs ? team.joueurs.length : 0;
    if (playerCount < 5) {
      return `Team needs ${5 - playerCount} more player(s) (minimum 5)`;
    }
    if (playerCount > 8) {
      return `Team has ${playerCount - 8} too many player(s) (maximum 8)`;
    }
    
    return "Team is valid";
  }

  getTeamCompletionRate(team: EquipeWithPlayersDto): number {
    if (!team.joueurs) {
      return 0;
    }
    
    // Calculate completion as a percentage of ideal team size (6 players as midpoint of 5-8)
    const idealSize = 6;
    const currentSize = team.joueurs.length;
    
    if (currentSize >= 8) {
      return 100; // Cap at 100%
    }
    
    return Math.round((currentSize / idealSize) * 100);
  }

  getProgressBarClass(team: EquipeWithPlayersDto): string {
    if (!team.joueurs) {
      return "bg-secondary";
    }
    
    const playerCount = team.joueurs.length;
    
    if (playerCount < 5) {
      return "bg-danger"; // Less than minimum
    } else if (playerCount >= 5 && playerCount <= 8) {
      return "bg-success"; // Within valid range
    } else {
      return "bg-warning"; // Exceeds maximum
    }
  }

  getValidTeamsCount(): number {
    return this.teams.filter(team => this.isValidTeam(team)).length;
  }

  getIncompleteTeamsCount(): number {
    return this.teams.filter(team => !this.isValidTeam(team)).length;
  }

  // Success message handling
  showSuccessMessage(message: string): void {
    this.successMessage = message;
    this.showSuccess = true;
    // Auto-dismiss after 3 seconds
    setTimeout(() => {
      this.showSuccess = false;
    }, 3000);
  }

  dismissSuccessMessage(): void {
    this.showSuccess = false;
  }

  // Error message handling
  showErrorMessage(message: string): void {
    this.errorMessage = message;
    this.showError = true;
    // Auto-dismiss after 5 seconds
    setTimeout(() => {
      this.showError = false;
    }, 5000);
  }

  dismissErrorMessage(): void {
    this.showError = false;
  }

  private handleSaveSuccess(): void {
    // Reload data to get fresh information from server
    this.loadData();
    
    this.closeTeamModal();
    
    // Show success feedback to user
    this.showSuccessMessage(this.isEditMode ? 'Team updated successfully!' : 'Team created successfully!');
  }

  private closeTeamModal(): void {
    if (this.teamModal) {
      const modalElement = this.teamModal.nativeElement;
      try {
        const modal = bootstrap.Modal.getInstance(modalElement);
        if (modal) {
          modal.hide();
        } else {
          const newModal = new bootstrap.Modal(modalElement);
          newModal.hide();
        }
      } catch (error) {
        console.error('Error closing modal with Bootstrap API:', error);
        // Fallback: simulate clicking the close button
        const closeButton = modalElement.querySelector('.btn-close');
        if (closeButton) {
          (closeButton as HTMLElement).click();
        }
      }
    }
  }
}