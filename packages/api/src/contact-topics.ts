/** What a contact message is about. The API, the database check and the contact page all use this one list. */
export const contactTopics = ['help', 'photos', 'delete-data', 'other'] as const
export type ContactTopic = (typeof contactTopics)[number]
