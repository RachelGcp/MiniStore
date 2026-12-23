using Microsoft.AspNetCore.Mvc;
using MiniStore.Api.Models;
using MiniStore.Api.Services;

namespace MiniStore.Api.Controllers;

[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly IProductService _products;

    public ProductsController(IProductService products) => _products = products;

    // GET /api/products
    [HttpGet]
    public ActionResult<IReadOnlyList<Product>> GetAll() => Ok(_products.GetAll());

    // GET /api/products/3
    [HttpGet("{id:int}")]
    public ActionResult<Product> GetById(int id)
    {
        var product = _products.GetById(id);
        return product is null ? NotFound() : Ok(product);
    }
}
