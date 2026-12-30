-- Books, and what was thought of them.
create table books (
  id text primary key not null,
  title text not null,
  author text not null default '',
  status text not null default 'later' check (status in ('later', 'reading', 'done')),
  added_at text not null,
  updated_at text not null
);
create index books_status on books (status, title);
