import { Application, ApplicationModelAction } from './application.model.js';
import { Cohort, CohortModelAction } from './cohort.model.js';
import { Track, TrackModelAction } from './track.model.js';

export const applicationEntities = [Application, Cohort, Track];

export const applicationModelActions = [
  ApplicationModelAction,
  CohortModelAction,
  TrackModelAction,
];
