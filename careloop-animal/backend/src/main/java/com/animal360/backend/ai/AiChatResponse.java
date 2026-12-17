package com.animal360.backend.ai;
import java.util.List;
public record AiChatResponse(String reply, String mode, List<String> memories,
 boolean retained, String reflection, String memoryStatus) {}
