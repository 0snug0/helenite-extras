// Every statement the app sends, in one place, so that it can move with the database.
export const list = `select books.id, books.title, books.author, books.status, books.updated_at, ratings.stars
  from books left join ratings on ratings.book_id = books.id
  where cast(? as text) = '' or books.status = ? order by books.title, books.id`;
export const counts = "select status, count(*) as books from books group by status order by status";
export const add = "insert into books (id, title, author, status, added_at, updated_at) values (?, ?, ?, ?, ?, ?)";
export const edit = "update books set title = ?, author = ?, status = ?, updated_at = ? where id = ? and updated_at = ?";
export const remove = "delete from books where id = ?";
export const rate = `insert into ratings (id, book_id, stars, updated_at) values (?, ?, ?, ?)
  on conflict (book_id) do update set stars = excluded.stars, updated_at = excluded.updated_at`;
export const average = "select coalesce(avg(stars), 0) as stars, coalesce(sum(stars), 0) as total, count(*) as books from ratings";
export const search = "select id, title from books where lower(title) like lower(?) order by title limit 20 offset 0";
export const ranked = "select books.title, ratings.stars, row_number() over (order by ratings.stars desc, books.title) as place from books join ratings on ratings.book_id = books.id order by place";
