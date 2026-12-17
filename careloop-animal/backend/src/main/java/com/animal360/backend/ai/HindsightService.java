package com.animal360.backend.ai;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import java.net.http.HttpClient;
import java.time.Duration;
@Service
public class HindsightService {
 private final RestClient client;
 public HindsightService(){
  var factory=new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
  factory.setReadTimeout(Duration.ofSeconds(90));
  client=RestClient.builder().requestFactory(factory).build();
 }
 private Map<?,?> post(String bank,String path,Map<String,?> body){
  String url=System.getenv("HINDSIGHT_API_URL"), key=System.getenv("HINDSIGHT_API_KEY");
  if(url==null || key==null || key.isBlank()) throw new IllegalStateException("Memory unavailable");
  return client.post().uri(url+"/v1/default/banks/"+bank+path).headers(h->h.setBearerAuth(key)).contentType(org.springframework.http.MediaType.APPLICATION_JSON).body(body).retrieve().body(Map.class);
 }
 public List<String> recall(String bank,String query){
  var result=post(bank,"/memories/recall",Map.of("query",query));
  if(result==null || !(result.get("results") instanceof List<?> rows)) throw new IllegalStateException("Invalid memory response");
  return rows.stream().filter(Map.class::isInstance).map(x->((Map<?,?>)x).get("text")).filter(String.class::isInstance).map(String.class::cast).distinct().limit(5).map(x->x.substring(0,Math.min(x.length(),1500))).toList();
 }
 public boolean retain(String bank,String text){
  var result=post(bank,"/memories",Map.of("items",List.of(Map.of("content",text))));
  return result!=null && Boolean.TRUE.equals(result.get("success")) && !Boolean.TRUE.equals(result.get("async"));
 }
 public String reflect(String bank,String query){
  var result=post(bank,"/reflect",Map.of("query",query));
  if(result!=null && result.get("text") instanceof String text)return text;
  throw new IllegalStateException("Invalid reflection response");
 }
}
