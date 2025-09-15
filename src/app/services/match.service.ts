import { Injectable } from '@angular/core';
import { HttpClient, HttpParams, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, retry } from 'rxjs/operators';
import { Match } from '../models/tournament.model';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class MatchService {
  private apiUrl = `${environment.apiUrl}/api/matches`;

  constructor(private http: HttpClient) { }

  private handleError(error: HttpErrorResponse) {
    let errorMessage = 'An unknown error occurred!';
    
    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Error: ${error.error.message}`;
    } else {
      // Server-side error
      if (error.status === 0) {
        errorMessage = 'Unable to connect to server. Please check your connection.';
      } else if (error.status === 400) {
        errorMessage = error.error || 'Bad request. Please check your input.';
      } else if (error.status === 401) {
        errorMessage = 'You are not authorized to perform this action.';
      } else if (error.status === 403) {
        errorMessage = 'Access forbidden. You do not have permission.';
      } else if (error.status === 404) {
        errorMessage = 'The requested resource was not found.';
      } else if (error.status === 500) {
        errorMessage = 'Internal server error. Please try again later.';
      } else {
        errorMessage = error.error || `Server returned code: ${error.status}`;
      }
    }
    
    console.error('Match Service Error:', error);
    return throwError(() => new Error(errorMessage));
  }

  getAllMatches(): Observable<Match[]> {
    return this.http.get<Match[]>(this.apiUrl)
      .pipe(
        retry(2),
        catchError(this.handleError)
      );
  }

  getMatchById(id: number): Observable<Match> {
    return this.http.get<Match>(`${this.apiUrl}/${id}`)
      .pipe(
        retry(1),
        catchError(this.handleError)
      );
  }

  createMatch(match: Partial<Match>): Observable<Match> {
    // Remove ID for new entities
    const matchToCreate = { ...match };
    delete (matchToCreate as any).id;
    return this.http.post<Match>(this.apiUrl, matchToCreate)
      .pipe(
        catchError(this.handleError)
      );
  }

  updateMatch(id: number, match: Partial<Match>): Observable<Match> {
    return this.http.put<Match>(`${this.apiUrl}/${id}`, match)
      .pipe(
        catchError(this.handleError)
      );
  }

  deleteMatch(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`)
      .pipe(
        catchError(this.handleError)
      );
  }

  getMatchsCount(): Observable<number> {
    return this.http.get<number>(`${this.apiUrl}/count/matchs`)
      .pipe(
        retry(1),
        catchError(this.handleError)
      );
  }

  getMatchsTermines(): Observable<Match[]> {
    return this.http.get<Match[]>(`${this.apiUrl}/termines`)
      .pipe(
        retry(1),
        catchError(this.handleError)
      );
  }

  getMatchsByDate(date: string): Observable<Match[]> {
    return this.http.get<Match[]>(`${this.apiUrl}/date/${date}`)
      .pipe(
        retry(1),
        catchError(this.handleError)
      );
  }

  getMatchsBetweenDates(dateDebut: string, dateFin: string): Observable<Match[]> {
    const params = new HttpParams()
      .set('dateDebut', dateDebut)
      .set('dateFin', dateFin);
    return this.http.get<Match[]>(`${this.apiUrl}/periode`, { params })
      .pipe(
        retry(1),
        catchError(this.handleError)
      );
  }
}