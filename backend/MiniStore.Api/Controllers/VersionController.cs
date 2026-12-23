using Microsoft.AspNetCore.Mvc;
using MiniStore.Api.Models;

namespace MiniStore.Api.Controllers;

[ApiController]
[Route("api/version")]
public class VersionController : ControllerBase
{
    private readonly IConfiguration _config;

    public VersionController(IConfiguration config) => _config = config;

    // GET /api/version
    // Both values come from configuration, so they differ per environment:
    //   App:Version          -> set by the build (Docker build-arg / env var App__Version)
    //   App:EnvironmentLabel -> set in appsettings.<Environment>.json
    [HttpGet]
    public ActionResult<VersionInfo> Get() =>
        Ok(new VersionInfo(_config["App:Version"] ?? "unknown", _config["App:EnvironmentLabel"] ?? "UNKNOWN"));
}
