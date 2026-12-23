using MiniStore.Api.Models;
using MiniStore.Api.Services;

namespace MiniStore.Tests;

public class OrderServiceTests
{
    private static OrderService CreateService() => new(new ProductService());

    private static CreateOrderRequest Request(params (int productId, int quantity)[] items) =>
        new(items.Select(i => new OrderItemRequest(i.productId, i.quantity)).ToList());

    [Fact]
    public void ValidOrder_CalculatesTotalFromServerPrices()
    {
        // Product 1 = 9.99, product 2 = 12.50  ->  2 * 9.99 + 1 * 12.50 = 32.48
        var order = CreateService().PlaceOrder(Request((1, 2), (2, 1)));

        Assert.Equal(32.48m, order.Total);
        Assert.Equal(2, order.Lines.Count);
        Assert.Equal(19.98m, order.Lines[0].LineTotal);
        Assert.NotEqual(Guid.Empty, order.OrderId);
    }

    [Fact]
    public void InvalidProductId_IsRejected()
    {
        var ex = Assert.Throws<OrderValidationException>(() => CreateService().PlaceOrder(Request((999, 1))));
        Assert.Contains("999", ex.Message);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(OrderService.MaxQuantityPerItem + 1)]
    public void InvalidQuantity_IsRejected(int quantity)
    {
        Assert.Throws<OrderValidationException>(() => CreateService().PlaceOrder(Request((1, quantity))));
    }

    [Fact]
    public void EmptyOrder_IsRejected()
    {
        Assert.Throws<OrderValidationException>(() => CreateService().PlaceOrder(new CreateOrderRequest(null)));
    }
}
