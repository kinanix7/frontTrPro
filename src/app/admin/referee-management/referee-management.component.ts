import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NavigationComponent } from '../../shared/navigation/navigation.component';
import { ArbitreService } from '../../services/arbitre.service';
import { EquipeService } from '../../services/equipe.service';
import { Arbitre, Equipe, ArbitreWithTeamDto, EquipeWithPlayersDto } from '../../models/tournament.model';

declare var bootstrap: any;

@Component({
  selector: 'app-referee-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavigationComponent],
  templateUrl: './referee-management.component.html',
  styleUrls: ['./referee-management.component.css']
})
export class RefereeManagementComponent implements OnInit {
  @ViewChild('refereeModal') refereeModal!: ElementRef;
  
  referees: ArbitreWithTeamDto[] = [];
  filteredReferees: ArbitreWithTeamDto[] = [];
  availableTeams: EquipeWithPlayersDto[] = [];
  
  currentReferee: Partial<ArbitreWithTeamDto> = {};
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
  selectedTeamFilter = '';

  constructor(
    private arbitreService: ArbitreService,
    private equipeService: EquipeService
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  refreshData(): void {
    this.loadData();
    this.showSuccessMessage('Data refreshed successfully!');
  }

  private loadData(): void {
    this.isLoading = true;
    
    // Clear any existing messages
    this.showSuccess = false;
    this.showError = false;
    
    // Load referees with team info and teams
    Promise.all([
      this.arbitreService.getAllArbitres().toPromise(),
      this.equipeService.getAllEquipes().toPromise()
    ]).then(([referees, teams]) => {
      this.referees = referees || [];
      this.availableTeams = teams || [];
      this.applyFilters();
      this.isLoading = false;
    }).catch(error => {
      console.error('Error loading data:', error);
      this.showErrorMessage('Failed to load data. Please try again.');
      this.loadMockData();
      this.isLoading = false;
    });
  }

  private loadMockData(): void {
    // Mock data for demonstration
    this.referees = [
      {
        id: 1,
        nom: 'Alex Johnson',
        equipeLiee: undefined
      },
      {
        id: 2,
        nom: 'Maria Garcia',
        equipeLiee: {
          id: 1,
          nom: 'Warriors'
        }
      },
      {
        id: 3,
        nom: 'David Smith',
        equipeLiee: undefined
      }
    ];
    
    this.availableTeams = [
      {
        id: 1,
        nom: 'Warriors',
        joueurs: [],
        nbVictoires: 0,
        nbDefaites: 0,
        points: 0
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
    
    this.applyFilters();
  }

  applyFilters(): void {
    let filtered = [...this.referees];
    
    // Search by name
    if (this.searchTerm.trim()) {
      const search = this.searchTerm.toLowerCase();
      filtered = filtered.filter(referee => 
        referee.nom.toLowerCase().includes(search)
      );
    }
    
    // Filter by team affiliation
    if (this.selectedTeamFilter) {
      if (this.selectedTeamFilter === 'unaffiliated') {
        filtered = filtered.filter(referee => !referee.equipeLiee);
      } else {
        const teamId = parseInt(this.selectedTeamFilter);
        filtered = filtered.filter(referee => referee.equipeLiee?.id === teamId);
      }
    }
    
    this.filteredReferees = filtered;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedTeamFilter = '';
    this.applyFilters();
  }

  openCreateModal(): void {
    this.isEditMode = false;
    this.currentReferee = {
      nom: ''
    };
    this.selectedTeamId = null;
  }

  openEditModal(referee: ArbitreWithTeamDto): void {
    this.isEditMode = true;
    this.currentReferee = { ...referee };
    // Handle both full Equipe object and DTO structure
    this.selectedTeamId = referee.equipeLiee?.id || null;
  }

  saveReferee(): void {
    if (!this.currentReferee.nom) {
      return;
    }
    
    this.isSaving = true;
    
    // Create referee object without team assignment first
    const refereeData: Partial<ArbitreWithTeamDto> = {
      nom: this.currentReferee.nom
    };
    
    // For existing referees, include the ID
    if (this.isEditMode && this.currentReferee.id) {
      (refereeData as any).id = this.currentReferee.id;
    }
    
    const operation = this.isEditMode
      ? this.arbitreService.updateArbitre(this.currentReferee.id!, refereeData)
      : this.arbitreService.createArbitre(refereeData);
    
    operation.subscribe({
      next: (referee) => {
        // Handle team assignment after referee is created/updated
        if (this.selectedTeamId) {
          // Assign referee to team
          this.arbitreService.assignRefereeToTeam(referee.id, this.selectedTeamId).subscribe({
            next: (updatedReferee) => {
              this.handleSaveSuccess(updatedReferee);
            },
            error: (error) => {
              console.error('Error assigning referee to team:', error);
              this.showErrorMessage('Failed to assign referee to team. Please try again.');
              this.isSaving = false;
            }
          });
        } else if (this.isEditMode && this.currentReferee.equipeLiee) {
          // Remove referee from team if no team is selected but referee was previously assigned
          this.arbitreService.removeRefereeFromTeam(referee.id).subscribe({
            next: (updatedReferee) => {
              this.handleSaveSuccess(updatedReferee);
            },
            error: (error) => {
              console.error('Error removing referee from team:', error);
              this.showErrorMessage('Failed to remove referee from team. Please try again.');
              this.isSaving = false;
            }
          });
        } else {
          this.handleSaveSuccess(referee);
        }
      },
      error: (error) => {
        console.error('Error saving referee:', error);
        this.showErrorMessage('Failed to save referee. Please try again.');
        this.isSaving = false;
      }
    });
  }

  private handleSaveSuccess(referee: ArbitreWithTeamDto): void {
    // Reload data to get fresh information from server
    this.loadData();
    
    this.isSaving = false;
    this.currentReferee = {};
    this.selectedTeamId = null;
    this.resetFormValidation();
    this.closeRefereeModal();
    
    // Show success feedback to user
    this.showSuccessMessage(this.isEditMode ? 'Referee updated successfully!' : 'Referee added successfully!');
  }

  private closeRefereeModal(): void {
    if (this.refereeModal) {
      const modalElement = this.refereeModal.nativeElement;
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

  private resetFormValidation(): void {
    // Reset form validation state if needed
    setTimeout(() => {
      const formElement = document.querySelector('#refereeModal form') as HTMLFormElement;
      if (formElement) {
        formElement.classList.remove('was-validated');
        const invalidInputs = formElement.querySelectorAll('.is-invalid');
        invalidInputs.forEach(input => input.classList.remove('is-invalid'));
      }
    }, 100);
  }

  deleteReferee(referee: ArbitreWithTeamDto): void {
    if (confirm(`Are you sure you want to delete referee ${referee.nom}?`)) {
      this.arbitreService.deleteArbitre(referee.id).subscribe({
        next: () => {
          // Reload data to get fresh information from server
          this.loadData();
          this.showSuccessMessage(`Referee ${referee.nom} deleted successfully!`);
        },
        error: (error) => {
          console.error('Error deleting referee:', error);
          this.showErrorMessage('Failed to delete referee. Please try again.');
        }
      });
    }
  }

  getAvailableRefereesCount(): number {
    return this.referees.filter(r => !r.equipeLiee).length;
  }

  getAffiliatedRefereesCount(): number {
    return this.referees.filter(r => r.equipeLiee).length;
  }

  getActiveMatchesCount(): number {
    // In a real implementation, this would come from match data
    return Math.floor(Math.random() * 10); // Mock data
  }

  getRefereeMemberMatches(referee: ArbitreWithTeamDto): number {
    // In a real implementation, this would come from match history
    return Math.floor(Math.random() * 20); // Mock data
  }

  getRefereeAvailabilityStatus(referee: ArbitreWithTeamDto): string {
    return referee.equipeLiee ? 'Restricted' : 'Available';
  }

  getRefereeStatusBadgeClass(referee: ArbitreWithTeamDto): string {
    return referee.equipeLiee ? 'bg-warning' : 'bg-success';
  }

  getRefereeStatusIcon(referee: ArbitreWithTeamDto): string {
    return referee.equipeLiee ? 'bi-exclamation-triangle' : 'bi-check-circle';
  }

  getRefereeStatusText(referee: ArbitreWithTeamDto): string {
    if (referee.equipeLiee) {
      return `Affiliated with ${referee.equipeLiee.nom}`;
    }
    return 'Independent - Can officiate any match';
  }

  getNoRefereesMessage(): string {
    if (this.searchTerm) {
      return `No referees found matching "${this.searchTerm}".`;
    }
    if (this.selectedTeamFilter) {
      return 'No referees match the selected team filter.';
    }
    return 'No referees have been added yet. Click "Add Referee" to get started.';
  }

  private showSuccessMessage(message: string): void {
    this.successMessage = message;
    this.showSuccess = true;
    
    // Auto-hide success message after 3 seconds
    setTimeout(() => {
      this.showSuccess = false;
      this.successMessage = '';
    }, 3000);
  }

  dismissSuccessMessage(): void {
    this.showSuccess = false;
    this.successMessage = '';
  }

  private showErrorMessage(message: string): void {
    this.errorMessage = message;
    this.showError = true;
    
    // Auto-hide error message after 5 seconds
    setTimeout(() => {
      this.showError = false;
      this.errorMessage = '';
    }, 5000);
  }

  dismissErrorMessage(): void {
    this.showError = false;
    this.errorMessage = '';
  }
}