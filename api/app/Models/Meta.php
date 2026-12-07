<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Meta extends Model
{
    protected $table = 'metas';

    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'nome',
        'quantidade',
    ];

    protected function casts(): array
    {
        return [
            'user_id' => 'integer',
            'quantidade' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
