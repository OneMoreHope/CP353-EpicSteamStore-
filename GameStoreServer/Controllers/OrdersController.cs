using GameStoreServer.Contracts;
using GameStoreServer.Services;
using Microsoft.AspNetCore.Mvc;

namespace GameStoreServer.Controllers;

[ApiController]
[Route("gamestore/v1/orders")]
public sealed class OrdersController(IOrderWalletService orderWalletService) : ControllerBase
{
    [HttpPost("{orderId:int}:refund")]
    public async Task<ActionResult<OrderResponseDto>> RefundOrder(int orderId, CancellationToken ct = default) =>
        Ok(await orderWalletService.RefundOrderAsync(orderId, ct));
}
