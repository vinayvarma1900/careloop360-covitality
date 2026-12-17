package com.animal360.backend.ai;
import jakarta.validation.constraints.*;
public class AiChatRequest {
 @NotBlank @Size(max=2000) private String message;
 @Positive private Long animalId;
 private boolean externalConsent;
 private boolean memoryEnabled;
 private boolean reflect;
 public String getMessage(){return message;}
 public void setMessage(String v){message=v;}
 public Long getAnimalId(){return animalId;}
 public void setAnimalId(Long v){animalId=v;}
 public boolean isExternalConsent(){return externalConsent;}
 public void setExternalConsent(boolean v){externalConsent=v;}
 public boolean isMemoryEnabled(){return memoryEnabled;}
 public void setMemoryEnabled(boolean v){memoryEnabled=v;}
 public boolean isReflect(){return reflect;}
 public void setReflect(boolean v){reflect=v;}
}
