import {
  MenteePrivateNote,
  MenteePrivateNoteModelAction,
} from './mentee-private-note.model.js';
import {
  MenteeSubmission,
  MenteeSubmissionModelAction,
} from './mentee-submission.model.js';
import { Mentor, MentorModelAction } from './mentor.model.js';
import {
  MentorActivity,
  MentorActivityModelAction,
} from './mentor-activity.model.js';
import {
  MentorApplication,
  MentorApplicationModelAction,
} from './mentor-application.model.js';
import {
  MentorAvailability,
  MentorAvailabilityModelAction,
} from './mentor-availability.model.js';
import {
  MentorBroadcast,
  MentorBroadcastModelAction,
} from './mentor-broadcast.model.js';
import {
  MentorInvitation,
  MentorInvitationModelAction,
} from './mentor-invitation.model.js';
import { MentorNote, MentorNoteModelAction } from './mentor-note.model.js';
import {
  MentorRating,
  MentorRatingModelAction,
} from './mentor-rating.model.js';
import {
  MentorSession,
  MentorSessionModelAction,
} from './mentor-session.model.js';
import {
  MentorWeeklyHour,
  MentorWeeklyHourModelAction,
} from './mentor-weekly-hour.model.js';
import {
  ProjectMentorFeedback,
  ProjectMentorFeedbackModelAction,
} from './project-mentor-feedback.model.js';

export const mentorEntities = [
  MenteePrivateNote,
  MenteeSubmission,
  Mentor,
  MentorActivity,
  MentorApplication,
  MentorAvailability,
  MentorBroadcast,
  MentorInvitation,
  MentorNote,
  MentorRating,
  MentorSession,
  MentorWeeklyHour,
  ProjectMentorFeedback,
];

export const mentorModelActions = [
  MenteePrivateNoteModelAction,
  MenteeSubmissionModelAction,
  MentorModelAction,
  MentorActivityModelAction,
  MentorApplicationModelAction,
  MentorAvailabilityModelAction,
  MentorBroadcastModelAction,
  MentorInvitationModelAction,
  MentorNoteModelAction,
  MentorRatingModelAction,
  MentorSessionModelAction,
  MentorWeeklyHourModelAction,
  ProjectMentorFeedbackModelAction,
];
