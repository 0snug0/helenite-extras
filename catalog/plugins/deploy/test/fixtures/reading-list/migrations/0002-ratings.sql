create table ratings (
  id text primary key not null,
  book_id text not null references books (id) on delete cascade,
  stars bigint not null check (stars between 1 and 5),
  weight double precision not null default 1,
  updated_at text not null
);
create unique index ratings_book on ratings (book_id);
alter table books add column pages bigint;
