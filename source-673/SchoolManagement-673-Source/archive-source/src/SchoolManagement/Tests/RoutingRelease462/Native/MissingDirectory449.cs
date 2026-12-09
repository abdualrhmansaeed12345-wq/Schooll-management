using System.Net;
using System.Text;
using SchoolManagement.Mobile;
internal sealed class MissingDirectory449 : HttpMessageHandler
{
 protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)
 {
  ct.ThrowIfCancellationRequested();
  if(request.Method!=HttpMethod.Post||request.RequestUri?.AbsoluteUri!=SchoolDirectory449.ResolveEndpoint)throw new InvalidOperationException("Unexpected test publisher request");
  return Task.FromResult(new HttpResponseMessage(HttpStatusCode.NotFound){Content=new StringContent("{\"ok\":false,\"code\":\"SCHOOL_ROUTE_NOT_FOUND\",\"message\":\"Synthetic missing school\",\"httpStatus\":404}",Encoding.UTF8,"application/json")});
 }
}
