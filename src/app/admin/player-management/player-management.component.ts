import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NavigationComponent } from '../../shared/navigation/navigation.component';
import { JoueurService } from '../../services/joueur.service';
import { EquipeService } from '../../services/equipe.service';
import { Joueur, TypeJoueur, JoueurWithTeamDto, EquipeWithPlayersDto } from '../../models/tournament.model';

// Declare Bootstrap types for modal
declare var bootstrap: any;

@Component({
  selector: 'app-player-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavigationComponent],
  templateUrl: './player-management.component.html',
  styleUrls: ['./player-management.component.css']
})
export class PlayerManagementComponent implements OnInit {
  @ViewChild('playerModal') playerModal!: ElementRef;
  
  players: JoueurWithTeamDto[] = [];
  filteredPlayers: JoueurWithTeamDto[] = [];
  availableTeams: EquipeWithPlayersDto[] = [];
  
  currentPlayer: Partial<JoueurWithTeamDto> = {};
  selectedTeamId: number | null = null;
  
  isLoading = true;
  isSaving = false;
  isEditMode = false;
  
  // Success message handling
  successMessage = '';
  showSuccess = false;
  
  // Error message handling
  errorMessage = '';
  showError = false;
  
  // Filters
  searchTerm = '';
  selectedType = '';
  teamFilter = '';
  
  // Expose enum to template
  TypeJoueur = TypeJoueur;

  constructor(
    private joueurService: JoueurService,
    private equipeService: EquipeService
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.isLoading = true;
    
    // Load players with team information and teams
    Promise.all([
      this.joueurService.getAllJoueurs().toPromise(),
      this.equipeService.getAllEquipes().toPromise()
    ]).then(([players, teams]) => {
      this.players = players || [];
      // Ensure joueurs array is initialized for each team
      this.availableTeams = (teams || []).map(team => ({
        ...team,
        joueurs: team.joueurs || []
      }));
      this.applyFilters();
      this.isLoading = false;
    }).catch(error => {
      console.error('Error loading data:', error);
      // Fall back to loading players without team info and then try teams
      this.loadDataFallback();
    });
  }

  private loadDataFallback(): void {
    // Fallback: try loading players and teams separately
    Promise.all([
      this.joueurService.getAllJoueurs().toPromise(),
      this.equipeService.getAllEquipes().toPromise()
    ]).then(([players, teams]) => {
      this.players = players || [];
      // Ensure joueurs array is initialized for each team
      this.availableTeams = (teams || []).map(team => ({
        ...team,
        joueurs: team.joueurs || []
      }));
      this.applyFilters();
      this.isLoading = false;
    }).catch(error => {
      console.error('Error loading data (fallback):', error);
      // Use mock data as last resort
      this.loadMockData();
      this.isLoading = false;
    });
  }

  private loadMockData(): void {
    this.players = [
      { id: 1, nom: 'John Doe', role: 'Point Guard', type: TypeJoueur.ELEVE, equipe: { id: 1, nom: 'Warriors' } },
      { id: 2, nom: 'Jane Smith', role: 'Center', type: TypeJoueur.PROFESSEUR, equipe: undefined },
      { id: 3, nom: 'Mike Johnson', role: 'Forward', type: TypeJoueur.ELEVE, equipe: { id: 2, nom: 'Lakers' } }
    ];
    
    this.availableTeams = [
      { id: 1, nom: 'Warriors', joueurs: [], nbVictoires: 0, nbDefaites: 0, points: 0 },
      { id: 2, nom: 'Lakers', joueurs: [], nbVictoires: 0, nbDefaites: 0, points: 0 }
    ];
    
    this.applyFilters();
  }

  applyFilters(): void {
    let filtered = [...this.players];
    
    // Search by name
    if (this.searchTerm.trim()) {
      const search = this.searchTerm.toLowerCase();
      filtered = filtered.filter(player => 
        player.nom.toLowerCase().includes(search)
      );
    }
    
    // Filter by type
    if (this.selectedType) {
      filtered = filtered.filter(player => player.type === this.selectedType);
    }
    
    // Filter by team status
    if (this.teamFilter === 'assigned') {
      filtered = filtered.filter(player => player.equipe);
    } else if (this.teamFilter === 'unassigned') {
      filtered = filtered.filter(player => !player.equipe);
    }
    
    this.filteredPlayers = filtered;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedType = '';
    this.teamFilter = '';
    this.applyFilters();
  }

  openCreateModal(): void {
    this.isEditMode = false;
    this.currentPlayer = {
      nom: '',
      role: '',
      type: TypeJoueur.ELEVE
    };
    this.selectedTeamId = null;
    
    // Reset any validation states
    setTimeout(() => {
      this.resetFormValidation();
    }, 100);
  }

  openEditModal(player: JoueurWithTeamDto): void {
    this.isEditMode = true;
    this.currentPlayer = { ...player };
    this.selectedTeamId = player.equipe?.id || null;
    
    // Reset any validation states
    setTimeout(() => {
      this.resetFormValidation();
    }, 100);
  }

  private resetFormValidation(): void {
    // Reset form validation states when modal opens
    const formElements = document.querySelectorAll('#playerModal .is-invalid');
    formElements.forEach(element => {
      element.classList.remove('is-invalid');
    });
  }

  savePlayer(): void {
    if (!this.currentPlayer.nom || !this.currentPlayer.role || !this.currentPlayer.type) {
      return;
    }
    
    this.isSaving = true;
    
    // Prepare player data for saving
    const playerToSave: Partial<JoueurWithTeamDto> = {
      nom: this.currentPlayer.nom,
      role: this.currentPlayer.role,
      type: this.currentPlayer.type
    };
    
    // For existing players, include the ID
    if (this.isEditMode && this.currentPlayer.id) {
      (playerToSave as any).id = this.currentPlayer.id;
    }
    
    const operation = this.isEditMode
      ? this.joueurService.updateJoueur(this.currentPlayer.id!, playerToSave)
      : this.joueurService.createJoueur(playerToSave);
    
    operation.subscribe({
      next: (savedPlayer) => {
        // Handle team assignment/unassignment if needed
        if (this.selectedTeamId && (!savedPlayer.equipe || savedPlayer.equipe.id !== this.selectedTeamId)) {
          // Assign to new team
          this.joueurService.assignPlayerToTeam(savedPlayer.id, this.selectedTeamId).subscribe({
            next: (updatedPlayer) => {
              this.updatePlayerInList(updatedPlayer);
              this.finalizeSave();
            },
            error: (error) => {
              console.error('Error assigning player to team:', error);
              this.isSaving = false;
              this.showErrorMessage('Player saved but failed to assign to team: ' + (error.error || 'Please try again'));
              // Still close modal since player was saved
              this.closePlayerModal();
            }
          });
        } else if (!this.selectedTeamId && savedPlayer.equipe) {
          // Unassign from team
          this.joueurService.unassignPlayerFromTeam(savedPlayer.id).subscribe({
            next: (updatedPlayer) => {
              this.updatePlayerInList(updatedPlayer);
              this.finalizeSave();
            },
            error: (error) => {
              console.error('Error unassigning player from team:', error);
              this.isSaving = false;
              this.showErrorMessage('Player saved but failed to unassign from team: ' + (error.error || 'Please try again'));
              // Still close modal since player was saved
              this.closePlayerModal();
            }
          });
        } else {
          // No team change needed
          this.updatePlayerInList(savedPlayer);
          this.finalizeSave();
        }
      },
      error: (error) => {
        console.error('Error saving player:', error);
        this.isSaving = false;
        this.showErrorMessage('Error saving player: ' + (error.error || 'Please try again'));
      }
    });
  }

  private updatePlayerInList(player: JoueurWithTeamDto): void {
    if (this.isEditMode) {
      const index = this.players.findIndex(p => p.id === player.id);
      if (index !== -1) {
        this.players[index] = player;
      }
    } else {
      this.players.push(player);
    }
    
    // Refresh the player list to get updated team information
    this.refreshPlayerData();
  }

  private refreshPlayerData(): void {
    // Refresh players with team info to ensure team data is up to date
    this.joueurService.getAllJoueurs().subscribe({
      next: (players) => {
        this.players = players || [];
        this.applyFilters();
      },
      error: (error) => {
        console.error('Error refreshing player data:', error);
        // Continue with current data if refresh fails
      }
    });
  }

  private finalizeSave(): void {
    this.applyFilters();
    this.isSaving = false;
    
    // Reset form
    this.currentPlayer = {};
    this.selectedTeamId = null;
    
    // Close the modal
    this.closePlayerModal();
    
    // Show success feedback to user
    this.showSuccessMessage(this.isEditMode ? 'Player updated successfully!' : 'Player created successfully!');
  }

  private closePlayerModal(): void {
    if (this.playerModal) {
      const modalElement = this.playerModal.nativeElement;
      
      try {
        // Try using Bootstrap Modal API first
        const modal = bootstrap.Modal.getInstance(modalElement);
        if (modal) {
          modal.hide();
        } else {
          // If no instance exists, create one and hide it
          const newModal = new bootstrap.Modal(modalElement);
          newModal.hide();
        }
      } catch (error) {
        console.warn('Bootstrap modal API not available, using fallback method');
        // Fallback: manually trigger the close button
        const closeButton = modalElement.querySelector('.btn-close');
        if (closeButton) {
          (closeButton as HTMLElement).click();
        }
      }
    }
  }

  deletePlayer(player: JoueurWithTeamDto): void {
    if (confirm(`Are you sure you want to delete ${player.nom}?`)) {
      this.joueurService.deleteJoueur(player.id).subscribe({
        next: () => {
          this.players = this.players.filter(p => p.id !== player.id);
          this.applyFilters();
          this.showSuccessMessage(`Player ${player.nom} deleted successfully!`);
        },
        error: (error) => {
          console.error('Error deleting player:', error);
          this.showErrorMessage('Failed to delete player. Please try again.');
        }
      });
    }
  }

  getStudentCount(): number {
    return this.filteredPlayers.filter(p => p.type === TypeJoueur.ELEVE).length;
  }

  getTeacherCount(): number {
    return this.filteredPlayers.filter(p => p.type === TypeJoueur.PROFESSEUR).length;
  }

  getUnassignedCount(): number {
    return this.filteredPlayers.filter(p => !p.equipe).length;
  }

  getNoPlayersMessage(): string {
    if (this.searchTerm) {
      return `No players found matching "${this.searchTerm}".`;
    }
    if (this.selectedType || this.teamFilter) {
      return 'No players match the selected filters.';
    }
    return 'No players have been added yet. Click "Add Player" to get started.';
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
}