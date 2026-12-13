-- migrate:up
-- Album Plus is switched off for now. Someone who runs out of guest photos writes on the contact page instead,
-- with the topic "photos" (it replaces "album-plus"). Existing messages keep their meaning.
alter table contact_messages drop constraint contact_messages_topic_check;
update contact_messages set topic = 'photos' where topic = 'album-plus';
alter table contact_messages
  add constraint contact_messages_topic_check check (topic in ('help', 'photos', 'delete-data', 'other'));

-- migrate:down
alter table contact_messages drop constraint contact_messages_topic_check;
update contact_messages set topic = 'album-plus' where topic = 'photos';
alter table contact_messages
  add constraint contact_messages_topic_check check (topic in ('help', 'album-plus', 'delete-data', 'other'));
