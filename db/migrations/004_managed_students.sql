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
