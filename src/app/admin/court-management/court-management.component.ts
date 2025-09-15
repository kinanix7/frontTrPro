import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { NavigationComponent } from '../../shared/navigation/navigation.component';
import { TerrainService } from '../../services/terrain.service';
import { MatchService } from '../../services/match.service';
import { Terrain, Match } from '../../models/tournament.model';

// Declare Bootstrap types for modal
declare var bootstrap: any;

@Component({
  selector: 'app-court-management',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NavigationComponent],
  templateUrl: './court-management.component.html',
  styleUrls: ['./court-management.component.css']


})
export class CourtManagementComponent implements OnInit {
  @ViewChild('courtModal') courtModal!: ElementRef;
  
  courts: Terrain[] = [];
  filteredCourts: Terrain[] = [];
  allMatches: Match[] = [];
  
  currentCourt: Partial<Terrain> = {};
  selectedCourt: Terrain | null = null;
  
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
  locationSearch = '';

  constructor(
    private terrainService: TerrainService,
    private matchService: MatchService
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.isLoading = true;
    
    // Load courts and matches
    Promise.all([
      this.terrainService.getAllTerrains().toPromise(),
      this.matchService.getAllMatches().toPromise()
    ]).then(([courts, matches]) => {
      this.courts = courts || [];
      this.allMatches = matches || [];
      this.applyFilters();
      this.isLoading = false;
    }).catch(error => {
      console.error('Error loading data:', error);
      this.loadMockData();
      this.isLoading = false;
    });
  }

  private loadMockData(): void {
    // Mock data for demonstration
    this.courts = [
      {
        id: 1,
        nom: 'Main Court',
        localisation: 'Main Gymnasium - Center Court'
      },
      {
        id: 2,
        nom: 'Court A',
        localisation: 'Sports Hall A - First Floor'
      },
      {
        id: 3,
        nom: 'Court B',
        localisation: 'Sports Hall B - Second Floor'
      }
    ];
    
    this.allMatches = [
      {
        id: 1,
        date: '2024-01-15',
        heure: '09:00',
        equipe1Id: 1,
        equipe1Nom: 'Warriors',
        equipe2Id: 2,
        equipe2Nom: 'Lakers',
        terrainId: 1,
        terrainNom: 'Main Court',
        termine: false
      },
      {
        id: 2,
        date: '2024-01-15',
        heure: '11:00',
        equipe1Id: 3,
        equipe1Nom: 'Bulls',
        equipe2Id: 4,
        equipe2Nom: 'Celtics',
        terrainId: 1,
        terrainNom: 'Main Court',
        termine: true
      }
    ];
    
    this.applyFilters();
  }

  applyFilters(): void {
    let filtered = [...this.courts];
    
    // Search by name
    if (this.searchTerm.trim()) {
      const search = this.searchTerm.toLowerCase();
      filtered = filtered.filter(court => 
        court.nom.toLowerCase().includes(search)
      );
    }
    
    // Search by location
    if (this.locationSearch.trim()) {
      const search = this.locationSearch.toLowerCase();
      filtered = filtered.filter(court => 
        court.localisation.toLowerCase().includes(search)
      );
    }
    
    this.filteredCourts = filtered;
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.locationSearch = '';
    this.applyFilters();
  }

  openCreateModal(): void {
    this.isEditMode = false;
    this.currentCourt = {
      nom: '',
      localisation: ''
    };
    
    // Reset any validation states
    setTimeout(() => {
      this.resetFormValidation();
    }, 100);
  }

  openEditModal(court: Terrain): void {
    this.isEditMode = true;
    this.currentCourt = { ...court };
    
    // Reset any validation states
    setTimeout(() => {
      this.resetFormValidation();
    }, 100);
  }

  private resetFormValidation(): void {
    // Reset form validation states when modal opens
    const formElements = document.querySelectorAll('#courtModal .is-invalid');
    formElements.forEach(element => {
      element.classList.remove('is-invalid');
    });
  }

  viewCourtSchedule(court: Terrain): void {
    this.selectedCourt = court;
  }

  saveCourt(): void {
    if (!this.currentCourt.nom || !this.currentCourt.localisation) {
      return;
    }
    
    this.isSaving = true;
    
    // Prepare court data for saving
    const courtToSave: Partial<Terrain> = {
      nom: this.currentCourt.nom,
      localisation: this.currentCourt.localisation
    };
    
    // For existing courts, include the ID
    if (this.isEditMode && this.currentCourt.id) {
      (courtToSave as any).id = this.currentCourt.id;
    }
    
    const operation = this.isEditMode
      ? this.terrainService.updateTerrain(this.currentCourt.id!, courtToSave as Terrain)
      : this.terrainService.createTerrain(courtToSave as Terrain);
    
    operation.subscribe({
      next: (court) => {
        if (this.isEditMode) {
          const index = this.courts.findIndex(c => c.id === court.id);
          if (index !== -1) {
            this.courts[index] = court;
          }
        } else {
          this.courts.push(court);
        }
        
        this.applyFilters();
        this.isSaving = false;
        this.currentCourt = {};
        
        // Close the modal
        this.closeCourtModal();
        
        // Show success feedback to user
        this.showSuccessMessage(this.isEditMode ? 'Court updated successfully!' : 'Court created successfully!');
      },
      error: (error) => {
        console.error('Error saving court:', error);
        this.isSaving = false;
        this.showErrorMessage('Error saving court: ' + (error.error || 'Please try again'));
      }
    });
  }

  private closeCourtModal(): void {
    if (this.courtModal) {
      const modalElement = this.courtModal.nativeElement;
      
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

  deleteCourt(court: Terrain): void {
    const matchCount = this.getCourtMatchCount(court);
    const warningMessage = matchCount > 0 
      ? `This court has ${matchCount} scheduled matches. Deleting it will affect the tournament schedule. Are you sure?`
      : `Are you sure you want to delete court "${court.nom}"?`;
      
    if (confirm(warningMessage)) {
      this.terrainService.deleteTerrain(court.id).subscribe({
        next: () => {
          this.courts = this.courts.filter(c => c.id !== court.id);
          this.applyFilters();
        },
        error: (error) => {
          console.error('Error deleting court:', error);
        }
      });
    }
  }

  getActiveCourtsCount(): number {
    return this.courts.length; // All courts are considered active for now
  }

  getBusyCourtsCount(): number {
    return this.courts.filter(court => this.getCourtMatchCount(court) > 0).length;
  }

  getCourtMatchCount(court: Terrain): number {
    return this.allMatches.filter(match => match.terrain?.id === court.id).length;
  }

  getCourtUtilizationRate(court: Terrain): number {
    const matches = this.getCourtMatchCount(court);
    // Simple calculation - in reality this would be more complex
    const maxPossibleMatches = 10; // Assuming max 10 matches per court
    return Math.min(Math.round((matches / maxPossibleMatches) * 100), 100);
  }

  getCourtMatches(court: Terrain): Match[] {
    return this.allMatches.filter(match => match.terrain?.id === court.id);
  }

  getNextMatch(court: Terrain): Match | null {
    const upcomingMatches = this.getCourtMatches(court)
      .filter(match => !match.termine)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    return upcomingMatches.length > 0 ? upcomingMatches[0] : null;
  }

  getCourtStatusBadgeClass(court: Terrain): string {
    const nextMatch = this.getNextMatch(court);
    if (nextMatch) {
      return 'bg-info';
    }
    return 'bg-success';
  }

  getCourtStatusIcon(court: Terrain): string {
    const nextMatch = this.getNextMatch(court);
    if (nextMatch) {
      return 'bi-clock';
    }
    return 'bi-check-circle';
  }

  getCourtStatusText(court: Terrain): string {
    const nextMatch = this.getNextMatch(court);
    if (nextMatch) {
      return 'Scheduled';
    }
    return 'Available';
  }

  getAverageUtilization(): number {
    if (this.courts.length === 0) return 0;
    const totalUtilization = this.courts.reduce((sum, court) => sum + this.getCourtUtilizationRate(court), 0);
    return Math.round(totalUtilization / this.courts.length);
  }

  getTotalMatchesCount(): number {
    return this.allMatches.length;
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  }

  getNoCourtsMessage(): string {
    if (this.searchTerm || this.locationSearch) {
      return 'No courts match your search criteria.';
    }
    return 'No courts have been added yet. Click "Add Court" to get started.';
  }

  // Helper methods for display
  getTeamName(match: Match, teamNumber: 1 | 2): string {
    if (teamNumber === 1) {
      return match.equipe1Nom || match.equipe1?.nom || 'Team 1';
    } else {
      return match.equipe2Nom || match.equipe2?.nom || 'Team 2';
    }
  }
  
  getCourtName(match: Match): string {
    return match.terrainNom || match.terrain?.nom || 'Unknown Court';
  }
  
  getRefereeName(match: Match): string {
    return match.arbitreNom || match.arbitre?.nom || 'No Referee';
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