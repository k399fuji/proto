INSERT INTO documents (title, doc_type, counterparties, executed_on, status, tags, storage_path)
VALUES
('SaaS 利用基本契約（ACME社）', 'contract', 'ACME, Inc.', '2024-12-15', 'active', 'SaaS,年間,自動更新', 'files/contract_acme_20241215.pdf'),
('OEM ライセンス証書 v2.1', 'license', 'FooSoft Co.,Ltd.', '2025-03-01', 'active', 'OEM,期限:2026-02-28,台数:100', 'files/license_oem_foo_v21.pdf'),
('NDA（秘密保持契約）- BetaWorks', 'contract', 'BetaWorks LLC', '2025-07-10', 'expired', 'NDA,単発,評価', 'files/nda_betaworks_20250710.pdf'),
('商用ライセンス証書（画像素材）', 'license', 'Stockly', '2023-09-05', 'terminated', '画像,商用,再配布不可', 'files/license_stockly_20230905.pdf');


INSERT INTO document_texts (doc_id, content)
VALUES
(1, '本契約はSaaSサービスの提供に関する基本条件を定めるものであり… 契約期間は1年、自動更新… 使用許諾… 料金… 解約条項…'),
(2, '本ライセンス証書はOEM 版ソフトウェア v2.1 の使用許諾に関する条件を示す。インストール上限は100台… 有効期限は2026-02-28…'),
(3, '秘密保持契約（NDA）。受領者は開示情報を厳密に管理し、第三者への開示を禁ず… 期間満了に伴い義務は…'),
(4, '画像素材の商用利用許諾証。再配布不可、著作権表記の要件… 期間途中解約条項…');