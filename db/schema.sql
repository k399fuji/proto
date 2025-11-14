-- ドキュメント本体のメタ情報
CREATE TABLE IF NOT EXISTS documents (
id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
title VARCHAR(255) NOT NULL,
doc_type ENUM('contract','license') NOT NULL,
counterparties TEXT NULL, -- 相手方（複数ならカンマ区切り想定）
executed_on DATE NULL, -- 契約締結日
status ENUM('draft','active','expired','terminated','pending') NOT NULL DEFAULT 'draft',
tags TEXT NULL,
storage_path VARCHAR(512) NULL, -- 実ファイルのパス（/backend/files/...）
file_hash VARCHAR(128) NULL, -- 任意：改ざん検知用ハッシュ
created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
FULLTEXT KEY ft_title (title),
FULLTEXT KEY ft_meta (counterparties, tags)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 本文テキスト（全文検索用に別テーブル）
CREATE TABLE IF NOT EXISTS document_texts (
doc_id BIGINT UNSIGNED NOT NULL,
content LONGTEXT,
PRIMARY KEY (doc_id),
FULLTEXT KEY ft_content (content),
CONSTRAINT fk_doc_texts FOREIGN KEY (doc_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;


-- 必要に応じて監査ログ等
CREATE TABLE IF NOT EXISTS search_logs (
id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
q VARCHAR(512) NULL,
status VARCHAR(64) NULL,
date_from DATE NULL,
date_to DATE NULL,
ip VARCHAR(64) NULL,
created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;