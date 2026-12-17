package com.animal360.backend.ai;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/ai")
public class AiAssistantController {
 private final AiAssistantService service;
 public AiAssistantController(AiAssistantService service){this.service=service;}
 @PostMapping("/chat")
 @PreAuthorize("hasAnyRole('OWNER','ADMIN')")
 public ResponseEntity<AiChatResponse> chat(@Valid @RequestBody AiChatRequest request){return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.chat(request));}
}
