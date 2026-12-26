# ERD

GitHub và VS Code (có extension Mermaid) hiển thị được sơ đồ này.

```mermaid
erDiagram
  user ||--o{ session : "đăng nhập"
  user ||--o{ account : "mật khẩu (hash)"
  user ||--o| user_settings : "cài đặt"
  user ||--o{ books : "sở hữu"
  user ||--o{ reading_goals : "sở hữu"
  user ||--o| reading_schedules : "sở hữu"
  user ||--o{ reading_journals : "sở hữu"
  user ||--o{ knowledge_notes : "sở hữu"
  user ||--o{ highlights : "sở hữu"
  user ||--o{ topics : "sở hữu"
  user ||--o{ tags : "sở hữu"
  books ||--o| book_covers : "xóa theo sách"
  books ||--o{ book_files : "xóa theo sách"
  book_files ||--o{ book_file_chunks : "xóa theo file"
  books ||--o{ reading_sessions : "xóa theo sách"
  books |o--o{ reading_journals : "giữ lại, book_id = null"
  books |o--o{ knowledge_notes : "giữ lại, book_id = null"
  books |o--o{ highlights : "giữ lại, book_id = null"
  books ||--o{ book_topics : ""
  topics ||--o{ book_topics : ""
  knowledge_notes ||--o{ note_topics : ""
  topics ||--o{ note_topics : ""
  knowledge_notes ||--o{ note_tags : ""
  tags ||--o{ note_tags : ""
  highlights ||--o{ highlight_tags : ""
  tags ||--o{ highlight_tags : ""
  knowledge_notes ||--o{ note_links : "note_a_id"
  knowledge_notes ||--o{ note_links : "note_b_id"

  books {
    uuid id PK
    text user_id FK
    text title
    book_status status
    int total_pages
    int pages_read
    date started_on
    date finished_on
  }
  book_files {
    uuid id PK
    uuid book_id FK
    text name
    int size
    int page_count
    int last_page
    text storage
    timestamp completed_at
  }
  reading_sessions {
    uuid id PK
    uuid book_id FK
    date read_on
    int start_page
    int end_page
    int minutes
  }
  reading_goals {
    uuid id PK
    goal_type type
    int target
    date starts_on
    date ends_on
    goal_status status
  }
  reading_schedules {
    text user_id PK
    text read_at
    int[] weekdays
    boolean enabled
    date starts_on
  }
  knowledge_notes {
    uuid id PK
    uuid book_id FK
    text title
    text content
    note_type type
    source_type source_type
    bool is_favorite
    bool is_pinned
  }
  note_links {
    uuid id PK
    uuid note_a_id FK
    uuid note_b_id FK
    text reason
  }
```
