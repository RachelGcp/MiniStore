using Microsoft.AspNetCore.Mvc;
using MiniStore.Api.Models;
using MiniStore.Api.Services;

namespace MiniStore.Api.Controllers;

[ApiController]
[Route("api/orders")]
public class OrdersController : ControllerBase
{
    private readonly IOrderService _orders;

    public OrdersController(IOrderService orders) => _orders = orders;

    // POST /api/orders   body: { "items": [ { "productId": 1, "quantity": 2 } ] }
    [HttpPost]
    public ActionResult<Order> Create(CreateOrderRequest request)
    {
        try
        {
            return Ok(_orders.PlaceOrder(request));
        }
        catch (OrderValidationException ex)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid order", Detail = ex.Message, Status = 400 });
        }
    }
    [HttpGet]
    public ActionResult<Order> GetOrderById(int id)
    {
        return Ok(_orders.GetOrderById(id));
    }
}
