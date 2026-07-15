import { SubstackClient, type ActivityFilter, type CreateAttachmentRequest, type CursorOptions, type EmailStatsOptions, type ProfilePostsOptions, type PublishNoteRequest } from 'unofficial-substack-sdk'
import type { RuntimeConfig } from './config.js'

/** The subset of the SDK consumed by the HTTP application. Exported for test doubles. */
export interface SubstackApi {
  getAuthenticatedProfile(): Promise<unknown>
  getPublicProfile(handle: string): Promise<unknown>
  getProfileById(id: number | string): Promise<unknown>
  getPost(id: number | string): Promise<unknown>
  getProfilePosts(id: number | string, options?: ProfilePostsOptions): Promise<unknown>
  getNotes(options?: CursorOptions): Promise<unknown>
  getProfileNotes(id: number | string, options?: CursorOptions): Promise<unknown>
  getNote(id: number | string): Promise<unknown>
  getComment(id: number | string): Promise<unknown>
  getPostComments(id: number | string): Promise<unknown>
  getEmailStats(options?: EmailStatsOptions): Promise<unknown>
  getAllEmailStats(options?: EmailStatsOptions): Promise<unknown>
  getSubscriberStats(): Promise<unknown>
  createAttachment(request: CreateAttachmentRequest): Promise<unknown>
  publishNote(request: PublishNoteRequest): Promise<unknown>
  getActivity(filter?: ActivityFilter): Promise<unknown>
  getUnreadActivity(): Promise<unknown>
  getFollowing(): Promise<unknown>
  testConnectivity(): Promise<boolean>
}

export function createSubstackClient(config: RuntimeConfig): SubstackApi {
  return new SubstackClient({
    sessionToken: config.sessionToken,
    publicationUrl: config.publicationUrl
  })
}
