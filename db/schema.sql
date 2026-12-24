CREATE TABLE IF NOT EXISTS users (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL,
 email VARCHAR(100) NOT NULL UNIQUE, password VARCHAR(255) NOT NULL,
 role ENUM('reader','librarian','admin') NOT NULL DEFAULT 'reader'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS sessions (
 sid VARCHAR(64) PRIMARY KEY,user_id INT NULL,csrf VARCHAR(64) NOT NULL,expires_at DATETIME NOT NULL,
 INDEX sessions_expiry(expires_at),FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(100) PRIMARY KEY,applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS reader_profiles (
 user_id INT PRIMARY KEY,reader_code VARCHAR(100) NULL UNIQUE,reader_type ENUM('student','faculty','researcher','other') NOT NULL DEFAULT 'student',
 verified BOOLEAN NOT NULL DEFAULT FALSE,unit VARCHAR(200) NOT NULL DEFAULT '',class_name VARCHAR(100) NOT NULL DEFAULT '',phone VARCHAR(30) NOT NULL DEFAULT '',subject VARCHAR(200) NOT NULL DEFAULT '',
 verified_by INT NULL,FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(verified_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS students (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 full_name VARCHAR(100) NOT NULL,
 student_number CHAR(9) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 enrollment_year SMALLINT UNSIGNED NOT NULL DEFAULT 2026,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 seed_key VARCHAR(64) NULL UNIQUE,
 CONSTRAINT students_number_format CHECK(student_number REGEXP '^[0-9]{9}$' AND LEFT(student_number,4)=CAST(enrollment_year AS CHAR)),
 CONSTRAINT students_active CHECK(is_active IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS student_accounts (
 id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
 student_id INT NOT NULL UNIQUE,
 user_id INT NOT NULL UNIQUE,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 FOREIGN KEY(student_id) REFERENCES students(id),
 FOREIGN KEY(user_id) REFERENCES users(id),
 CONSTRAINT student_accounts_active CHECK(is_active IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS library_cards (
 id INT AUTO_INCREMENT PRIMARY KEY,user_id INT NOT NULL UNIQUE,code VARCHAR(100) NOT NULL UNIQUE,
 valid_from DATE NOT NULL,valid_until DATE NOT NULL,status ENUM('active','blocked') NOT NULL DEFAULT 'active',
 FOREIGN KEY(user_id) REFERENCES users(id),CHECK(valid_until>=valid_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS card_checks (
 id INT AUTO_INCREMENT PRIMARY KEY,user_id INT NOT NULL,staff_id INT NOT NULL,purpose VARCHAR(40) NOT NULL,checked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(staff_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS documents (
 id INT AUTO_INCREMENT PRIMARY KEY,code VARCHAR(100) NOT NULL UNIQUE,title VARCHAR(300) NOT NULL,author VARCHAR(300) NOT NULL,
 category ENUM('textbook','specialist','general','reference_only') NOT NULL,
 isbn VARCHAR(30) NOT NULL DEFAULT '',issn VARCHAR(30) NOT NULL DEFAULT '',keywords VARCHAR(1000) NOT NULL DEFAULT '',
 publisher VARCHAR(200) NOT NULL DEFAULT '',publication_place VARCHAR(200) NOT NULL DEFAULT '',publication_year INT NULL,
 language VARCHAR(100) NOT NULL DEFAULT 'Tiếng Việt',format VARCHAR(100) NOT NULL DEFAULT 'Sách',ddc VARCHAR(100) NOT NULL DEFAULT '',cutter VARCHAR(100) NOT NULL DEFAULT '',course_code VARCHAR(100) NOT NULL DEFAULT '',
 description TEXT NULL,active BOOLEAN NOT NULL DEFAULT TRUE,added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 cover_image_path VARCHAR(255) NOT NULL DEFAULT '',cover_image_source VARCHAR(500) NOT NULL DEFAULT '',
 cover_image_alt VARCHAR(500) NOT NULL DEFAULT '',cover_image_kind ENUM('official','illustration') NOT NULL DEFAULT 'illustration',
 INDEX documents_isbn(isbn),INDEX documents_title(title),CHECK(publication_year IS NULL OR publication_year BETWEEN 1000 AND 9999)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS document_copies (
 id INT AUTO_INCREMENT PRIMARY KEY,document_id INT NOT NULL,accession VARCHAR(100) NOT NULL UNIQUE,location VARCHAR(200) NOT NULL,
 status ENUM('available','borrowed','awaiting_shelving','reserved','damaged','lost','unavailable') NOT NULL DEFAULT 'available',
 FOREIGN KEY(document_id) REFERENCES documents(id),INDEX copies_availability(document_id,status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS library_requests (
 id INT AUTO_INCREMENT PRIMARY KEY,user_id INT NOT NULL,source ENUM('online','counter') NOT NULL,
 status ENUM('pending','approved','rejected','borrowed','returned','cancelled') NOT NULL DEFAULT 'pending',
 note TEXT NOT NULL,agreement BOOLEAN NOT NULL,created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,created_by INT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS library_request_items (
 id INT AUTO_INCREMENT PRIMARY KEY,request_id INT NOT NULL,document_id INT NOT NULL,copy_id INT NULL,found_by INT NULL,found_at DATETIME NULL,in_subject BOOLEAN NOT NULL DEFAULT FALSE,
 FOREIGN KEY(request_id) REFERENCES library_requests(id),FOREIGN KEY(document_id) REFERENCES documents(id),FOREIGN KEY(copy_id) REFERENCES document_copies(id),FOREIGN KEY(found_by) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS loans (
 id INT AUTO_INCREMENT PRIMARY KEY,request_item_id INT NOT NULL UNIQUE,user_id INT NOT NULL,copy_id INT NOT NULL,
 checkout_date DATE NOT NULL,due_date DATE NULL,max_renewals INT NOT NULL DEFAULT 0,renewal_count INT NOT NULL DEFAULT 0,policy_json JSON NOT NULL,
 state ENUM('borrowed','received','incident','closed') NOT NULL DEFAULT 'borrowed',received_at DATETIME NULL,closed_at DATETIME NULL,staff_id INT NOT NULL,
 active_copy_id INT GENERATED ALWAYS AS (IF(closed_at IS NULL,copy_id,NULL)) STORED UNIQUE,
 FOREIGN KEY(request_item_id) REFERENCES library_request_items(id),FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(copy_id) REFERENCES document_copies(id),FOREIGN KEY(staff_id) REFERENCES users(id),
 INDEX loans_reader(user_id,state,due_date),CHECK(renewal_count>=0 AND renewal_count<=max_renewals),CHECK(due_date IS NULL OR due_date>=checkout_date)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS loan_events (
 id INT AUTO_INCREMENT PRIMARY KEY,loan_id INT NULL,request_id INT NULL,actor_id INT NOT NULL,action VARCHAR(100) NOT NULL,details JSON NOT NULL,created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(loan_id) REFERENCES loans(id),FOREIGN KEY(request_id) REFERENCES library_requests(id),FOREIGN KEY(actor_id) REFERENCES users(id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS renewal_requests (
 id INT AUTO_INCREMENT PRIMARY KEY,loan_id INT NOT NULL,requested_by INT NOT NULL,status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',reason VARCHAR(1000) NOT NULL DEFAULT '',old_due DATE NULL,new_due DATE NULL,created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,processed_at DATETIME NULL,staff_id INT NULL,
 pending_loan_id INT GENERATED ALWAYS AS (IF(status='pending',loan_id,NULL)) STORED UNIQUE,
 FOREIGN KEY(loan_id) REFERENCES loans(id),FOREIGN KEY(requested_by) REFERENCES users(id),FOREIGN KEY(staff_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS reservations (
 id INT AUTO_INCREMENT PRIMARY KEY,user_id INT NOT NULL,document_id INT NOT NULL,copy_id INT NULL,
 status ENUM('waiting','ready','fulfilled','cancelled') NOT NULL DEFAULT 'waiting',created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 active_key VARCHAR(100) GENERATED ALWAYS AS (IF(status IN('waiting','ready'),CONCAT(user_id,':',document_id),NULL)) STORED UNIQUE,
 FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(document_id) REFERENCES documents(id),FOREIGN KEY(copy_id) REFERENCES document_copies(id),INDEX reservations_queue(document_id,status,id)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS incidents (
 id INT AUTO_INCREMENT PRIMARY KEY,loan_id INT NOT NULL,kind ENUM('damaged','lost') NOT NULL,note TEXT NOT NULL,status ENUM('open','resolved') NOT NULL DEFAULT 'open',resolution TEXT NULL,created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,resolved_at DATETIME NULL,staff_id INT NOT NULL,
 FOREIGN KEY(loan_id) REFERENCES loans(id),FOREIGN KEY(staff_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS notices (
 id INT AUTO_INCREMENT PRIMARY KEY,user_id INT NOT NULL,title VARCHAR(300) NOT NULL,body TEXT NOT NULL,due_response DATE NULL,snapshot JSON NOT NULL,created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,staff_id INT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(id),FOREIGN KEY(staff_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
