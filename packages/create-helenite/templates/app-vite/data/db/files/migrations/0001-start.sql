-- The app's tables. Every table has a text id and updated_at; dates are UTC text from db.now().
create table items (
  id text primary key not null,
  title text not null,
  created_at text not null,
  updated_at text not null
);
