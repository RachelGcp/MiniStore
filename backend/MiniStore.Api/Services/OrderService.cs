using MiniStore.Api.Models;

namespace MiniStore.Api.Services;

/// <summary>Thrown when an order request is invalid. The controller turns it into HTTP 400.</summary>
public class OrderValidationException : Exception
{
    public OrderValidationException(string message) : base(message) { }
}

public interface IOrderService
{
    Order PlaceOrder(CreateOrderRequest request);
    Order GetOrderById(int id);
}

/// <summary>
/// Validates an order and calculates its price.
/// Never trust the browser: prices always come from the server-side catalog.
/// Orders are stored in memory only, so they are LOST when the application restarts.
/// </summary>
public class OrderService : IOrderService
{
    public const int MaxQuantityPerItem = 99;

    private readonly IProductService _products;
    private readonly List<Order> _orders = new();
    private readonly object _lock = new();

    public OrderService(IProductService products) => _products = products;

    public Order PlaceOrder(CreateOrderRequest request)
    {
        if (request.Items is null || request.Items.Count == 0)
            throw new OrderValidationException("The order must contain at least one item.");

        var lines = new List<OrderLine>();
        foreach (var item in request.Items)
        {
            var product = _products.GetById(item.ProductId)
                ?? throw new OrderValidationException($"Product {item.ProductId} does not exist.");

            if (item.Quantity < 1 || item.Quantity > MaxQuantityPerItem)
                throw new OrderValidationException(
                    $"Quantity for product {item.ProductId} must be between 1 and {MaxQuantityPerItem}.");

            lines.Add(new OrderLine(product.Id, product.Name, product.Price, item.Quantity,
                product.Price * item.Quantity));
        }

        var order = new Order(Guid.NewGuid(), DateTime.UtcNow, lines, lines.Sum(l => l.LineTotal));

        lock (_lock) // the service is a singleton, so protect the shared list
        {
            _orders.Add(order);
        }
        return order;
    }
    public Order GetOrderById(int id)
    {
        return _orders[id];
    }
}
