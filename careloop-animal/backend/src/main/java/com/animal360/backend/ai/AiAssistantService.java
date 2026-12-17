package com.animal360.backend.ai;
import java.util.*;
import com.animal360.backend.service.CurrentUserService;
import com.animal360.backend.repository.AnimalRepository;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
@Service
public class AiAssistantService {
 private final CurrentUserService users; private final AnimalRepository animals;
 private final HindsightService memory; private final GroqService groq; private final DemoHealthcareService demo;
 public AiAssistantService(CurrentUserService users,AnimalRepository animals,HindsightService memory,GroqService groq,DemoHealthcareService demo){this.users=users;this.animals=animals;this.memory=memory;this.groq=groq;this.demo=demo;}
 public AiChatResponse chat(AiChatRequest request){
  var user=users.getCurrentUser();
  if(!Set.of("OWNER","ADMIN").contains(user.getRole()))throw new ResponseStatusException(HttpStatus.FORBIDDEN);
  Long animalId=request.getAnimalId();
  if(animalId!=null){var animal=animals.findById(animalId).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
   if(!Objects.equals(animal.getOwnerId(),user.getUserId()))throw new ResponseStatusException(HttpStatus.FORBIDDEN);}
  String message=request.getMessage().strip();
  String fallback=demo.getReply(message);
  if(fallback.startsWith("EMERGENCY WARNING"))return new AiChatResponse(fallback,"emergency",List.of(),false,null,"not-used");
  if(!request.isExternalConsent())return new AiChatResponse(fallback,"offline",List.of(),false,null,"consent-required");
  // Deployment-specific namespace prevents test and production bank collisions.
  String namespace=System.getenv("CARELOOP_MEMORY_NAMESPACE");
  if(namespace==null || !namespace.matches("[a-zA-Z0-9-]{8,80}"))return new AiChatResponse(fallback,"offline",List.of(),false,null,"namespace-required");
  String bank="careloop-"+namespace+"-u"+user.getUserId()+"-animal-"+(animalId==null?"general":animalId);
  List<String> recalled=List.of(); String status=request.isMemoryEnabled()?"ok":"disabled"; boolean retained=false; String reflection=null;
  if(request.isMemoryEnabled())try{recalled=memory.recall(bank,message);}catch(RuntimeException e){
    logProviderFailure("Hindsight recall", e);
    status="recall-unavailable";
}
  String reply;
  try{reply=groq.reply(message,recalled);}catch(RuntimeException e){
    logProviderFailure("Groq", e);
    return new AiChatResponse(fallback,"offline",recalled,false,null,"llm-unavailable");
}
  if(request.isMemoryEnabled()){
   if (message.toLowerCase(Locale.ROOT).startsWith("remember that ")
    && !message.contains("?")) {
    try {
        retained = memory.retain(
            bank,
            "Unverified user report: " + message.substring(14).strip()
        );
        if (!retained) status = "retain-unconfirmed";
    } catch (RuntimeException e) {
        status = "retain-unavailable";
    }
}
   if(request.isReflect())try{reflection=memory.reflect(bank,"Summarize relevant user-reported preferences and follow-up context only. Do not diagnose or recommend treatment. Question: "+message);}catch(RuntimeException e){status="reflection-unavailable";}
  }
  return new AiChatResponse(reply+"\n\nGeneral information only; consult a veterinarian for medical decisions.","live",recalled,retained,reflection,status);
 }

 private static void logProviderFailure(String provider, RuntimeException e) {
    var logger = org.slf4j.LoggerFactory.getLogger(AiAssistantService.class);

    if (e instanceof IllegalStateException) {
    String reason = e.getMessage();

    if (java.util.Set.of(
        "AI unavailable",
        "Memory unavailable",
        "Empty AI response",
        "Invalid memory response",
        "Invalid reflection response"
    ).contains(reason == null ? "" : reason)) {
        logger.error("{} failed: {}", provider, reason);
    } else {
        logger.error("{} failed: unexpected IllegalStateException", provider);
    }
} else if (e instanceof org.springframework.web.client.RestClientResponseException response) {
        logger.error("{} failed: HTTP {}", provider, response.getStatusCode());
    } else {
        Throwable root = e;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        logger.error("{} failed: exception={}, rootCause={}",
            provider,
            e.getClass().getSimpleName(),
            root.getClass().getSimpleName());
    }
 }
}
