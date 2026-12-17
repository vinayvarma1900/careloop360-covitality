
-- ==========================================
-- ANIMAL360 AI
-- AI ASSISTANT AND NOTIFICATION TABLES
-- ==========================================

-- 1. AI Conversations
CREATE TABLE ai_conversations (
    conversation_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    animal_id BIGINT,
    title VARCHAR(200),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_ai_conversation_user
        FOREIGN KEY (user_id) REFERENCES users(user_id),

    CONSTRAINT fk_ai_conversation_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id)
);


-- 2. AI Messages
CREATE TABLE ai_messages (
    message_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id BIGINT NOT NULL,
    sender_type VARCHAR(20) NOT NULL,
    message_content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_ai_message_conversation
        FOREIGN KEY (conversation_id)
        REFERENCES ai_conversations(conversation_id),

    CONSTRAINT chk_ai_sender
        CHECK (sender_type IN ('USER', 'ASSISTANT'))
);


-- 3. Notifications
CREATE TABLE notifications (
    notification_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    animal_id BIGINT,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    related_entity_id BIGINT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_notification_user
        FOREIGN KEY (user_id) REFERENCES users(user_id),

    CONSTRAINT fk_notification_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id)
);


-- 4. Reminders
CREATE TABLE reminders (
    reminder_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    animal_id BIGINT NOT NULL,
    reminder_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    due_at TIMESTAMP NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_reminder_user
        FOREIGN KEY (user_id) REFERENCES users(user_id),

    CONSTRAINT fk_reminder_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id),

    CONSTRAINT chk_reminder_status
        CHECK (status IN ('PENDING', 'SENT', 'COMPLETED', 'CANCELLED'))
);


-- 5. Notification Preferences
CREATE TABLE notification_preferences (
    preference_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    email_enabled BOOLEAN DEFAULT TRUE,
    in_app_enabled BOOLEAN DEFAULT TRUE,
    sms_enabled BOOLEAN DEFAULT FALSE,
    vaccination_alerts BOOLEAN DEFAULT TRUE,
    appointment_alerts BOOLEAN DEFAULT TRUE,
    medication_alerts BOOLEAN DEFAULT TRUE,
    order_alerts BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_notification_preference_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
);


-- ==========================================
-- INDEXES
-- ==========================================

CREATE INDEX idx_ai_conversations_user
    ON ai_conversations(user_id);

CREATE INDEX idx_ai_messages_conversation
    ON ai_messages(conversation_id);

CREATE INDEX idx_notifications_user
    ON notifications(user_id);

CREATE INDEX idx_notifications_unread
    ON notifications(user_id, is_read);

CREATE INDEX idx_reminders_due_at
    ON reminders(due_at);

CREATE INDEX idx_reminders_status
    ON reminders(status);
