export type MediaType = "Movie" | "TV-Show" | "Anime" | "Game";
export type MediaStatus = "Watching" | "Completed" | "Plan to Watch";
export type PrivacyLevel = "public" | "friends_only";
export type ReactionEmoji = "🔥" | "❤️" | "🤯" | "😂";

export interface CastMember {
  personId: string;
  name: string;
  role: string;
  photoUrl: string;
}

export interface MediaItem {
  mediaKey: string;
  externalId: string;
  mediaType: MediaType;
  title: string;
  overview: string;
  posterUrl: string;
  backdropUrl: string;
  releaseYear: string;
  runtimeOrMeta: string;
  communityScore: number;
  youtubeTrailerKey: string;
  genres: string[];
  platforms: string[];
  castCrew: CastMember[];
  similarKeys: string[];
}

export interface PersonCredit {
  mediaKey: string;
  externalId: string;
  mediaType: MediaType;
  title: string;
  posterUrl: string;
  releaseYear: string;
  popularity: number;
  role: string;
}

export interface PersonProfile {
  personId: string;
  name: string;
  biography: string;
  photoUrl: string;
  birthday: string;
  birthplace: string;
  department: string;
  credits: PersonCredit[];
}

export interface FavoriteSlot {
  mediaKey: string;
  mediaType: MediaType;
  title: string;
  posterUrl: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  avatarUrl: string;
  bio: string;
  privacyLevel: PrivacyLevel;
  favoriteFour: FavoriteSlot[];
  inviteCode: string;
  createdAt: string;
}

export interface LibraryEntry {
  id: string;
  userId: string;
  mediaKey: string;
  title: string;
  mediaType: MediaType;
  status: MediaStatus;
  liked: boolean;
  rating: number | null;
  dateAdded: string; // DD/MM/YYYY preserved
  statusDate: string; // DD/MM/YYYY preserved
  imgUrl: string;
  genres: string[];
  updatedAt: string;
}

export interface DiaryReview {
  id: string;
  userId: string;
  mediaKey: string;
  mediaTitle: string;
  mediaType: MediaType;
  posterUrl: string;
  rating: number | null;
  reviewText: string;
  hasSpoilers: boolean;
  rewatchCount: number;
  loggedDate: string; // YYYY-MM-DD or DD/MM/YYYY
  createdAt: string;
}

export interface CustomList {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  isPublic: boolean;
  isCollaborative: boolean;
  collaboratorIds: string[];
  clonedFromId?: string;
  createdAt: string;
}

export interface ListItem {
  id: string;
  listId: string;
  mediaKey: string;
  addedBy: string;
  note: string;
  position: number;
  upvoteUserIds: string[];
  createdAt: string;
}

export interface Friendship {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
}

export interface ActivityReaction {
  eventId: string;
  userId: string;
  emoji: ReactionEmoji;
}

export interface ActivityComment {
  id: string;
  eventId: string;
  userId: string;
  parentCommentId: string | null;
  body: string;
  hasSpoilers: boolean;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  userId: string;
  eventType:
    | "logged"
    | "rated"
    | "liked"
    | "reviewed"
    | "list_created"
    | "status_updated";
  mediaKey: string | null;
  mediaTitle: string;
  mediaType?: MediaType;
  posterUrl: string;
  rating: number | null;
  summary: string;
  hasSpoilers: boolean;
  createdAt: string;
}

export interface DirectRecommendation {
  id: string;
  senderId: string;
  recipientId: string;
  mediaKey: string;
  mediaTitle: string;
  mediaType: MediaType;
  posterUrl: string;
  note: string;
  status: "pending" | "watchlisted" | "already_seen" | "replied";
  replyText: string;
  createdAt: string;
}

export interface WatchPollOption {
  mediaKey: string;
  title: string;
  mediaType: MediaType;
  posterUrl: string;
}

export interface WatchPoll {
  id: string;
  creatorId: string;
  title: string;
  participantIds: string[];
  options: WatchPollOption[];
  votes: Record<string, string>; // userId -> option mediaKey
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  actorId: string | null;
  notifType:
    | "friend_request"
    | "friend_accept"
    | "recommendation"
    | "comment"
    | "reaction"
    | "list_invite"
    | "watch_poll";
  title: string;
  body: string;
  link: string;
  isRead: boolean;
  createdAt: string;
}
